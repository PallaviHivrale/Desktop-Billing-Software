package com.product.management.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.product.management.entity.Category;
import com.product.management.entity.Subcategory;
import com.product.management.repository.CategoryRepository;
import com.product.management.repository.SubcategoryRepository;

@RestController
@RequestMapping("/api/subcategories")
@CrossOrigin(origins = "*")
public class SubcategoryController {

    @Autowired
    private SubcategoryRepository subcategoryRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    // Request data for adding or updating subcategory
    public static class SubcategoryRequest {
        private String name;
        private Long categoryId;

        public String getName() {
            return name;
        }

        public void setName(String name) {
            this.name = name;
        }

        public Long getCategoryId() {
            return categoryId;
        }

        public void setCategoryId(Long categoryId) {
            this.categoryId = categoryId;
        }
    }

    // Get subcategories by category ID
    @GetMapping("/category/{categoryId}")
    public ResponseEntity<?> getSubcategories(
            @PathVariable Long categoryId) {

        if (!categoryRepository.existsById(categoryId)) {
            return ResponseEntity.notFound().build();
        }

        List<Subcategory> subcategories =
                subcategoryRepository
                .findByCategory_IdOrderByNameAsc(categoryId);

        return ResponseEntity.ok(subcategories);
    }

    // Add new subcategory
    @PostMapping
    public ResponseEntity<?> addSubcategory(
            @RequestBody SubcategoryRequest request) {

        if (request.getName() == null || request.getName().isBlank()
                || request.getCategoryId() == null) {
            return ResponseEntity.badRequest()
                    .body("Subcategory name and category are required");
        }

        String name = request.getName().trim();

        Category category = categoryRepository
                .findById(request.getCategoryId()).orElse(null);

        if (category == null) {
            return ResponseEntity.badRequest()
                    .body("Selected category does not exist");
        }

        if (subcategoryRepository
                .existsByNameIgnoreCaseAndCategory_Id(
                        name, category.getId())) {
            return ResponseEntity.badRequest()
                    .body("Subcategory already exists in this category");
        }

        Subcategory subcategory = new Subcategory();
        subcategory.setName(name);
        subcategory.setCategory(category);

        return ResponseEntity.ok(
                subcategoryRepository.save(subcategory));
    }

    // Update subcategory
    @PutMapping("/{id}")
    public ResponseEntity<?> updateSubcategory(
            @PathVariable Long id,
            @RequestBody SubcategoryRequest request) {

        if (request.getName() == null || request.getName().isBlank()
                || request.getCategoryId() == null) {
            return ResponseEntity.badRequest()
                    .body("Subcategory name and category are required");
        }

        Subcategory subcategory =
                subcategoryRepository.findById(id).orElse(null);

        if (subcategory == null) {
            return ResponseEntity.notFound().build();
        }

        Category category = categoryRepository
                .findById(request.getCategoryId()).orElse(null);

        if (category == null) {
            return ResponseEntity.badRequest()
                    .body("Selected category does not exist");
        }

        String name = request.getName().trim();

        boolean duplicate = subcategoryRepository
                .findByCategory_IdOrderByNameAsc(category.getId())
                .stream()
                .anyMatch(s -> !s.getId().equals(id)
                        && s.getName().equalsIgnoreCase(name));

        if (duplicate) {
            return ResponseEntity.badRequest()
                    .body("Subcategory already exists in this category");
        }

        subcategory.setName(name);
        subcategory.setCategory(category);

        return ResponseEntity.ok(
                subcategoryRepository.save(subcategory));
    }

    // Delete subcategory
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteSubcategory(
            @PathVariable Long id) {

        if (!subcategoryRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }

        subcategoryRepository.deleteById(id);

        return ResponseEntity.noContent().build();
    }
}
