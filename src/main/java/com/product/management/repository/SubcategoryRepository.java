package com.product.management.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.product.management.entity.Subcategory;

public interface SubcategoryRepository extends JpaRepository<Subcategory, Long> {

    List<Subcategory> findByCategory_IdOrderByNameAsc(Long categoryId);

    boolean existsByNameIgnoreCaseAndCategory_Id(String name, Long categoryId);
}
