package com.product.management.service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.product.management.entity.Customer;
import com.product.management.repository.CustomerRepository;

@Service
@Transactional
public class CustomerService {

    private static final String NAME_REGEX = "^[A-Za-z]+(?: [A-Za-z]+)+$";
    private static final String MOBILE_REGEX = "^[6-9][0-9]{9}$";
    private static final String EMAIL_REGEX = "^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$";
    private static final String GST_REGEX = "^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$";
    private static final String ADDRESS_REGEX = "^[A-Za-z0-9 ,./#-]+$";

    private final CustomerRepository customerRepository;

    public CustomerService(CustomerRepository customerRepository) {
        this.customerRepository = customerRepository;
    }

    @Transactional(readOnly = true)
    public List<Customer> getAllCustomers(String search) {
        if (search != null && !search.trim().isEmpty()) {
            String query = search.trim();

            Map<Long, Customer> uniqueMatches = new LinkedHashMap<>();

            for (Customer c : customerRepository.findByNameStartingWithIgnoreCaseOrderByNameAsc(query)) {
                uniqueMatches.putIfAbsent(c.getId(), c);
            }
            for (Customer c : customerRepository.findByMobileStartingWithIgnoreCaseOrderByNameAsc(query)) {
                uniqueMatches.putIfAbsent(c.getId(), c);
            }
            for (Customer c : customerRepository.findByGstNumberStartingWithIgnoreCaseOrderByNameAsc(query)) {
                uniqueMatches.putIfAbsent(c.getId(), c);
            }

            List<Customer> results = new ArrayList<>(uniqueMatches.values());
            results.sort(Comparator.comparing(
                    c -> c.getName() == null ? "" : c.getName().toLowerCase()
            ));
            return results;
        }
        return customerRepository.findAllByOrderByIdDesc();
    }

    @Transactional(readOnly = true)
    public Customer getCustomerById(Long id) {
        return customerRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Customer not found with ID: " + id));
    }

    public Customer createCustomer(Customer customer) {
        normalizeAndValidate(customer);

        if (customerRepository.existsByMobile(customer.getMobile())) {
            throw new IllegalArgumentException(
                    "A customer with mobile " + customer.getMobile() + " already exists.");
        }

        customer.setId(null);
        customer.setCreatedDate(null);
        return customerRepository.save(customer);
    }

    public Customer updateCustomer(Long id, Customer updatedData) {
        Customer existing = getCustomerById(id);

        // Customer name cannot be edited once created; keep existing name
        updatedData.setName(existing.getName());
        normalizeAndValidate(updatedData);

        Optional<Customer> duplicateMobileOwner = customerRepository.findByMobile(updatedData.getMobile());
        if (duplicateMobileOwner.isPresent() && !duplicateMobileOwner.get().getId().equals(id)) {
            throw new IllegalArgumentException(
                    "Mobile number " + updatedData.getMobile() + " is already used by another customer.");
        }

        existing.setName(existing.getName());
        existing.setMobile(updatedData.getMobile());
        existing.setEmail(updatedData.getEmail());
        existing.setGstNumber(updatedData.getGstNumber());
        existing.setAddress(updatedData.getAddress());

        return customerRepository.save(existing);
    }

    public void deleteCustomer(Long id) {
        Customer existing = getCustomerById(id);
        customerRepository.delete(existing);
    }

    private void normalizeAndValidate(Customer customer) {
        // 1. Customer Name: Required, name + surname (at least two words), only letters and spaces
        String name = customer.getName() == null ? "" : customer.getName().trim().replaceAll("\\s+", " ");
        if (name.isEmpty()) {
            throw new IllegalArgumentException("Customer name and surname are required.");
        }
        if (!name.matches(NAME_REGEX)) {
            throw new IllegalArgumentException(
                    "Customer name must include first name and surname using only letters and spaces.");
        }
        customer.setName(name);

        // 2. Mobile Number: Required, exactly 10 digits, starts with 6-9
        String mobile = customer.getMobile() == null ? "" : customer.getMobile().trim();
        if (mobile.isEmpty()) {
            throw new IllegalArgumentException("Mobile number is required.");
        }
        if (!mobile.matches(MOBILE_REGEX)) {
            throw new IllegalArgumentException(
                    "Mobile number must be a valid 10-digit number starting with 6, 7, 8, or 9.");
        }
        customer.setMobile(mobile);

        // 3. Email: Optional; if provided, must be a valid email format
        if (customer.getEmail() != null) {
            String trimmedEmail = customer.getEmail().trim();
            if (trimmedEmail.isEmpty()) {
                customer.setEmail(null);
            } else {
                if (!trimmedEmail.matches(EMAIL_REGEX)) {
                    throw new IllegalArgumentException("Please enter a valid email address.");
                }
                customer.setEmail(trimmedEmail);
            }
        }

        // 4. GST Number: Optional; if provided, must be 15 characters with valid GSTIN structure
        if (customer.getGstNumber() != null) {
            String trimmedGst = customer.getGstNumber().trim().toUpperCase();
            if (trimmedGst.isEmpty()) {
                customer.setGstNumber(null);
            } else {
                if (trimmedGst.length() != 15 || !trimmedGst.matches(GST_REGEX)) {
                    throw new IllegalArgumentException(
                            "Please enter a valid 15-character GST number.");
                }
                customer.setGstNumber(trimmedGst);
            }
        }

        // 5. Address: Required, only letters, numbers, spaces and , . / # -
        String address = customer.getAddress() == null ? "" : customer.getAddress().trim().replaceAll("\\s+", " ");
        if (address.isEmpty()) {
            throw new IllegalArgumentException("Address is required.");
        }
        if (!address.matches(ADDRESS_REGEX)) {
            throw new IllegalArgumentException(
                    "Address can only contain letters, numbers, spaces, and , . / # - characters.");
        }
        customer.setAddress(address);
    }
}