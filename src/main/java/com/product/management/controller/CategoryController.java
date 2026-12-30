package com.product.management.controller;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.product.management.entity.Category;
import com.product.management.repository.CategoryRepository;
import com.product.management.repository.SubcategoryRepository;

@RestController
@RequestMapping("/api/categories")
@CrossOrigin(origins = "*")
public class CategoryController {

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private SubcategoryRepository subcategoryRepository;

    // Get all categories
    @GetMapping
    public List<Category> getAllCategories() {
        return categoryRepository.findAll();
    }

    // Add new category
    @PostMapping
    public ResponseEntity<?> addCategory(@RequestBody Category category) {

        if (category.getName() == null || category.getName().isBlank()) {
            return ResponseEntity.badRequest().body("Category name is required");
        }

        String name = category.getName().trim();

        if (categoryRepository.existsByNameIgnoreCase(name)) {
            return ResponseEntity.badRequest().body("Category already exists");
        }

        category.setName(name);

        return ResponseEntity.ok(categoryRepository.save(category));
    }

    // Update category
    @PutMapping("/{id}")
    public ResponseEntity<?> updateCategory(
            @PathVariable Long id,
            @RequestBody Category updatedCategory) {

        if (updatedCategory.getName() == null ||
                updatedCategory.getName().isBlank()) {
            return ResponseEntity.badRequest().body("Category name is required");
        }

        return categoryRepository.findById(id).map(category -> {

            String name = updatedCategory.getName().trim();

            boolean duplicate = categoryRepository.findAll().stream()
                    .anyMatch(c -> !c.getId().equals(id)
                            && c.getName().equalsIgnoreCase(name));

            if (duplicate) {
                return ResponseEntity.badRequest().body("Category already exists");
            }

            category.setName(name);

            return ResponseEntity.ok(categoryRepository.save(category));

        }).orElse(ResponseEntity.notFound().build());
    }

    // Delete category
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteCategory(@PathVariable Long id) {

        if (!categoryRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }

        if (!subcategoryRepository
                .findByCategory_IdOrderByNameAsc(id).isEmpty()) {
            return ResponseEntity.badRequest()
                    .body("Delete subcategories before deleting this category");
        }

        categoryRepository.deleteById(id);

        return ResponseEntity.noContent().build();
    }
}
