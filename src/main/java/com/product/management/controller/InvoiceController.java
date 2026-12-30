package com.product.management.controller;

import com.product.management.dto.CreateInvoiceRequest;
import com.product.management.entity.Invoice;
import com.product.management.service.InvoiceService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/invoices")
public class InvoiceController {

    private final InvoiceService invoiceService;

    public InvoiceController(InvoiceService invoiceService) {
        this.invoiceService = invoiceService;
    }

    @PostMapping
    public ResponseEntity<?> createInvoice(@RequestBody CreateInvoiceRequest request) {
        try {
            Invoice saved = invoiceService.createInvoice(request);
            return ResponseEntity.status(HttpStatus.CREATED).body(saved);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }
    }

    @GetMapping
    public List<Invoice> getAllInvoices() {
        return invoiceService.getGeneratedInvoices();
    }

    @GetMapping("/drafts")
    public List<Invoice> getDraftInvoices() {
        return invoiceService.getDrafts();
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getInvoiceById(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(invoiceService.getInvoiceById(id));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", ex.getMessage()));
        }
    }
    
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteDraft(@PathVariable Long id) {
        try {
            invoiceService.deleteDraft(id);
            return ResponseEntity.ok(Map.of("message", "Draft deleted successfully"));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", ex.getMessage()));
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("message", ex.getMessage()));
        }
    }
    
    @PatchMapping("/{id}/payment")
    public ResponseEntity<?> recordRemainingPayment(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        try {
            BigDecimal amount = body.get("amount") != null
                    ? new BigDecimal(body.get("amount").toString())
                    : BigDecimal.ZERO;
            String paymentMode = body.get("paymentMode") != null
                    ? body.get("paymentMode").toString()
                    : null;

            Invoice updated = invoiceService.recordPayment(id, amount, paymentMode);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", ex.getMessage()));
        }
    }
}