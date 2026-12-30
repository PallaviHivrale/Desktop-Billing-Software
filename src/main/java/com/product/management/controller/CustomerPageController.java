package com.product.management.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class CustomerPageController 
{
	@GetMapping("/customers")
	public String customerpage()
	{
		return "redirect:/customers.html";
	}
}
