package com.product.management.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.product.management.entity.Customer;

@Repository
public interface CustomerRepository extends JpaRepository<Customer, Long> {

    Optional<Customer> findByMobile(String mobile);

    boolean existsByMobile(String mobile);

    List<Customer> findAllByOrderByIdDesc();

    List<Customer> findByNameStartingWithIgnoreCaseOrderByNameAsc(String name);
    
    List<Customer> findByMobileStartingWithIgnoreCaseOrderByNameAsc(String mobile);
    
    List<Customer> findByGstNumberStartingWithIgnoreCaseOrderByNameAsc(String gstNumber);
}