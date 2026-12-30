package com.product.management.repository;

import com.product.management.entity.Invoice;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {
    List<Invoice> findAllByOrderByIdDesc();
    List<Invoice> findByStatusOrderByIdDesc(String status);
}