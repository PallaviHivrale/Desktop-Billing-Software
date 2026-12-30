package com.product.management.config;

import com.product.management.entity.Admin;
import com.product.management.repository.AdminRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class DataInitializer {

    @Bean
    public CommandLineRunner initDatabase(AdminRepository adminRepository) {

        return args -> {

            // Check whether admin already exists
            if (adminRepository.findByUsername("admin").isEmpty()) {

                Admin admin = new Admin();

                admin.setUsername("admin");
                admin.setEmail("admin@gmail.com");
                admin.setPassword("admin123");

                adminRepository.save(admin);

                System.out.println("Default Admin created successfully!");

            }
        };
    }
}