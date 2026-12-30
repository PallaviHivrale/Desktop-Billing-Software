package com.product.management.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class LoginController {

    @GetMapping("/login/admin")
    public String showAdminLogin() {

        return "redirect:/login.html";
    }
    
    @GetMapping("/dashboard")
    public String showDashboard() {

        return "redirect:/dashboard.html";
    }
}

