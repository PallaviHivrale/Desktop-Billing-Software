package com.product.management.service;

import com.product.management.dto.CreateInvoiceRequest;
import com.product.management.dto.InvoiceItemRequest;
import com.product.management.entity.Customer;
import com.product.management.entity.Invoice;
import com.product.management.entity.InvoiceItem;
import com.product.management.entity.Product;
import com.product.management.repository.CustomerRepository;
import com.product.management.repository.InvoiceRepository;
import com.product.management.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;

@Service
public class InvoiceService {

    private final InvoiceRepository invoiceRepository;
    private final CustomerRepository customerRepository;
    private final ProductRepository productRepository;

    public InvoiceService(InvoiceRepository invoiceRepository,
                          CustomerRepository customerRepository,
                          ProductRepository productRepository) {
        this.invoiceRepository = invoiceRepository;
        this.customerRepository = customerRepository;
        this.productRepository = productRepository;
    }

    @Transactional
    public Invoice createInvoice(CreateInvoiceRequest req) {
        if (req.getCustomerId() == null) {
            throw new IllegalArgumentException("Customer is required");
        }
        if (req.getItems() == null || req.getItems().isEmpty()) {
            throw new IllegalArgumentException("At least one product item is required");
        }

        Customer customer = customerRepository.findById(req.getCustomerId())
                .orElseThrow(() -> new IllegalArgumentException("Customer not found: " + req.getCustomerId()));

        String invoiceStatus = "DRAFT".equalsIgnoreCase(req.getStatus()) ? "DRAFT" : "GENERATED";
        boolean deductStock = "GENERATED".equals(invoiceStatus);

        if (deductStock && (req.getPaymentMode() == null || req.getPaymentMode().isBlank())) {
            throw new IllegalArgumentException("Payment mode is required to generate invoice");
        }

        Invoice invoice = new Invoice();
        invoice.setCustomer(customer);
        invoice.setInvoiceDate(
                (req.getInvoiceDate() != null && !req.getInvoiceDate().isBlank())
                        ? req.getInvoiceDate()
                        : LocalDate.now().format(DateTimeFormatter.ofPattern("dd/MM/yyyy"))
        );
        invoice.setStatus(invoiceStatus);
        invoice.setPaymentMode(req.getPaymentMode());
        invoice.setInvoiceNumber(generateInvoiceNumber(invoiceStatus));

        BigDecimal subtotal = BigDecimal.ZERO;
        BigDecimal totalGst = BigDecimal.ZERO;

        for (InvoiceItemRequest itemReq : req.getItems()) {
            if (itemReq.getProductId() == null || itemReq.getQuantity() == null || itemReq.getQuantity() <= 0) {
                throw new IllegalArgumentException("Invalid product item or quantity");
            }

            Product product = productRepository.findById(itemReq.getProductId())
                    .orElseThrow(() -> new IllegalArgumentException("Product not found: " + itemReq.getProductId()));

            int qty = itemReq.getQuantity();
            int currentStock = product.getAvailableStock() != null ? product.getAvailableStock() : 0;

            if (deductStock && qty > currentStock) {
                throw new IllegalArgumentException("Insufficient stock for product: " + product.getName());
            }

            if (deductStock) {
                product.setAvailableStock(currentStock - qty);
                productRepository.save(product);
            }

            BigDecimal unitPrice = itemReq.getUnitPrice() != null
                    ? itemReq.getUnitPrice()
                    : BigDecimal.valueOf(product.getBasePrice() != null ? product.getBasePrice() : 0.0);

            BigDecimal gstRate = itemReq.getGstRate() != null
                    ? itemReq.getGstRate()
                    : BigDecimal.valueOf(product.getGstPercent() != null ? product.getGstPercent() : 0.0);

            BigDecimal lineBase = unitPrice.multiply(BigDecimal.valueOf(qty));
            BigDecimal lineGst = lineBase.multiply(gstRate).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
            BigDecimal lineTotal = lineBase.add(lineGst).setScale(2, RoundingMode.HALF_UP);

            subtotal = subtotal.add(lineBase);
            totalGst = totalGst.add(lineGst);

            InvoiceItem invoiceItem = new InvoiceItem();
            invoiceItem.setProduct(product);
            invoiceItem.setProductName(product.getName());
            invoiceItem.setQuantity(qty);
            invoiceItem.setUnitPrice(unitPrice.setScale(2, RoundingMode.HALF_UP));
            invoiceItem.setGstRate(gstRate.setScale(2, RoundingMode.HALF_UP));
            invoiceItem.setLineTotal(lineTotal);

            invoice.addItem(invoiceItem);
        }

        subtotal = subtotal.setScale(2, RoundingMode.HALF_UP);
        totalGst = totalGst.setScale(2, RoundingMode.HALF_UP);
        BigDecimal grossTotal = subtotal.add(totalGst);

        BigDecimal discountPct = req.getDiscountPercent() != null ? req.getDiscountPercent() : BigDecimal.ZERO;
        if (discountPct.compareTo(BigDecimal.ZERO) < 0) discountPct = BigDecimal.ZERO;
        if (discountPct.compareTo(BigDecimal.valueOf(100)) > 0) discountPct = BigDecimal.valueOf(100);

        BigDecimal discountAmount = grossTotal.multiply(discountPct)
                .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        BigDecimal finalPayable = grossTotal.subtract(discountAmount).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        BigDecimal paidAmount = req.getPaidAmount() != null
                ? req.getPaidAmount().max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        String paymentStatus;
        if (paidAmount.compareTo(finalPayable) >= 0 && finalPayable.compareTo(BigDecimal.ZERO) > 0) {
            paymentStatus = "PAID";
        } else if (finalPayable.compareTo(BigDecimal.ZERO) == 0) {
            paymentStatus = "PAID";
        } else if (paidAmount.compareTo(BigDecimal.ZERO) > 0) {
            paymentStatus = "PARTIAL";
        } else {
            paymentStatus = "UNPAID";
        }

        invoice.setSubtotal(subtotal);
        invoice.setTotalGst(totalGst);
        invoice.setDiscountPercent(discountPct.setScale(2, RoundingMode.HALF_UP));
        invoice.setDiscountAmount(discountAmount);
        invoice.setFinalPayable(finalPayable);
        invoice.setPaidAmount(paidAmount);
        invoice.setPaymentStatus(paymentStatus);

        return invoiceRepository.save(invoice);
    }

    public List<Invoice> getAllInvoices() {
        return invoiceRepository.findAllByOrderByIdDesc();
    }

    public List<Invoice> getGeneratedInvoices() {
        return invoiceRepository.findByStatusOrderByIdDesc("GENERATED");
    }

    public List<Invoice> getDrafts() {
        return invoiceRepository.findByStatusOrderByIdDesc("DRAFT");
    }

    public Invoice getInvoiceById(Long id) {
        return invoiceRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Invoice not found: " + id));
    }

    @Transactional
    public void deleteDraft(Long id) {
        Invoice invoice = invoiceRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Invoice not found: " + id));

        if (!"DRAFT".equalsIgnoreCase(invoice.getStatus())) {
            throw new IllegalStateException("Only DRAFT invoices can be deleted.");
        }

        invoiceRepository.delete(invoice);
    }

    private String generateInvoiceNumber(String status) {
        String prefix = "DRAFT".equals(status) ? "DRF" : "INV";
        String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        return prefix + "-" + LocalDate.now().getYear() + "-" + suffix;
    }
    
    @Transactional
    public Invoice recordPayment(Long id, BigDecimal additionalPayment, String paymentMode) {
        Invoice invoice = invoiceRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Invoice not found: " + id));

        if (!"GENERATED".equalsIgnoreCase(invoice.getStatus())) {
            throw new IllegalStateException("Payments can only be recorded on generated invoices.");
        }

        if (additionalPayment == null || additionalPayment.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Payment amount must be greater than zero.");
        }

        BigDecimal finalPayable = invoice.getFinalPayable() != null ? invoice.getFinalPayable() : BigDecimal.ZERO;
        BigDecimal currentPaid = invoice.getPaidAmount() != null ? invoice.getPaidAmount() : BigDecimal.ZERO;
        BigDecimal remainingBalance = finalPayable.subtract(currentPaid).max(BigDecimal.ZERO);

        if (remainingBalance.compareTo(BigDecimal.ZERO) == 0) {
            throw new IllegalStateException("This invoice is already fully paid.");
        }

        if (additionalPayment.compareTo(remainingBalance) > 0) {
            throw new IllegalArgumentException("Amount cannot exceed remaining balance of ₹" + remainingBalance);
        }

        BigDecimal newTotalPaid = currentPaid.add(additionalPayment).setScale(2, RoundingMode.HALF_UP);
        invoice.setPaidAmount(newTotalPaid);

        if (paymentMode != null && !paymentMode.isBlank()) {
            invoice.setPaymentMode(paymentMode);
        }

        if (newTotalPaid.compareTo(finalPayable) >= 0) {
            invoice.setPaymentStatus("PAID");
        } else {
            invoice.setPaymentStatus("PARTIAL");
        }

        return invoiceRepository.save(invoice);
    }
}