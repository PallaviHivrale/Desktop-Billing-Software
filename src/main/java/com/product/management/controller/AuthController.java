package com.product.management.controller;

import com.product.management.entity.Admin;
import com.product.management.repository.AdminRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    @Autowired
    private AdminRepository adminRepository;

    @PostMapping("/login")
    public ResponseEntity<?> loginAdmin(@RequestBody Map<String, String> credentials) {
        String username = credentials.get("username");
        String password = credentials.get("password");

        if (username == null || username.isBlank()
                || password == null || password.isBlank()) {

            return ResponseEntity.badRequest().body(
                    Map.of("message", "Username and password are required")
            );
        }
        
        Optional<Admin> adminOpt = adminRepository.findByUsernameOrEmail(username, username);

        if (adminOpt.isPresent() && adminOpt.get().getPassword().equals(password)) {
            return ResponseEntity.ok(Map.of("message", "Login Successful", "status", "success"));
        } else {
            return ResponseEntity.status(401).body(Map.of("message", "Invalid Username or Password", "status", "error"));
        }
    }
}