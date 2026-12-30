package com.product.management.controller;

import com.product.management.entity.Product;
import com.product.management.repository.ProductRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    @Autowired
    private ProductRepository productRepository;

    @GetMapping
    public List<Product> getAllProducts() {
        return productRepository.findAll();
    }

    @PostMapping
    public ResponseEntity<Product> addProduct(@RequestBody Product product) {

        if (product.getStatus() == null || product.getStatus().isBlank()) {
            product.setStatus("ACTIVE");
        } else {
            product.setStatus(product.getStatus().toUpperCase());
        }

        if (product.getBasePrice() != null && product.getGstPercent() != null) {
            double mrp = product.getBasePrice()
                    + (product.getBasePrice() * (product.getGstPercent() / 100.0));
            product.setMrpWithTax(Math.round(mrp * 100.0) / 100.0);
        }

        Product savedProduct = productRepository.save(product);

        return ResponseEntity.ok(savedProduct);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Product> updateProduct(
            @PathVariable Long id,
            @RequestBody Product updatedProduct) {

        return productRepository.findById(id).map(existingProduct -> {

            if (updatedProduct.getBasePrice() != null) {
                existingProduct.setBasePrice(updatedProduct.getBasePrice());
            }

            if (updatedProduct.getGstPercent() != null) {
                existingProduct.setGstPercent(updatedProduct.getGstPercent());
            }

            if (updatedProduct.getAvailableStock() != null) {
                existingProduct.setAvailableStock(updatedProduct.getAvailableStock());
            }

            if (updatedProduct.getLowStockAlertLevel() != null) {
                existingProduct.setLowStockAlertLevel(
                        updatedProduct.getLowStockAlertLevel());
            }

            if (updatedProduct.getStatus() != null
                    && !updatedProduct.getStatus().isBlank()) {
                existingProduct.setStatus(
                        updatedProduct.getStatus().toUpperCase()
                );
            }

            if (existingProduct.getBasePrice() != null
                    && existingProduct.getGstPercent() != null) {

                double mrp = existingProduct.getBasePrice()
                        + (existingProduct.getBasePrice() * (existingProduct.getGstPercent() / 100.0));

                existingProduct.setMrpWithTax(
                        Math.round(mrp * 100.0) / 100.0);
            }

            Product savedProduct = productRepository.save(existingProduct);

            return ResponseEntity.ok(savedProduct);

        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteProduct(@PathVariable Long id) {

        if (!productRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }

        productRepository.deleteById(id);

        return ResponseEntity.noContent().build();
    }
}