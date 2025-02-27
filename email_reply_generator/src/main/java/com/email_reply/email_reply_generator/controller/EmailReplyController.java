package com.email_reply.email_reply_generator.controller;

import com.email_reply.email_reply_generator.dto.EmailReplyRequest;
import com.email_reply.email_reply_generator.dto.EmailReplyResponse;
import com.email_reply.email_reply_generator.service.EmailReplyService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api")
// Remove @CrossOrigin annotation since we now handle it in CorsConfig
@Slf4j
public class EmailReplyController {

    @Autowired
    private EmailReplyService emailReplyService;

    // Simple health check for connectivity testing
    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> healthCheck() {
        log.info("Health check requested");
        Map<String, String> response = new HashMap<>();
        response.put("status", "up");
        response.put("timestamp", new java.util.Date().toString());
        return ResponseEntity.ok(response);
    }
    
    // Handle OPTIONS preflight requests explicitly
    @RequestMapping(value = "/generate-reply", method = RequestMethod.OPTIONS)
    public ResponseEntity<?> handleOptions() {
        return ResponseEntity.ok().build();
    }

    @PostMapping("/generate-reply")
    public ResponseEntity<Map<String, String>> generateReply(@RequestBody Map<String, String> request) {
        log.info("Received request: {}", request);
        
        String emailContent = request.get("content");
        if (emailContent == null) {
            // Try alternative keys for backward compatibility
            emailContent = request.get("emailContent");
            if (emailContent == null) {
                emailContent = request.get("email");
            }
        }
        
        String tone = request.get("tone");
        if (tone == null) {
            tone = "professional"; // Default tone
        }
        
        log.info("Processing email content length: {}, tone: {}", 
                emailContent != null ? emailContent.length() : 0, 
                tone);

        try {
            if (emailContent == null || emailContent.trim().isEmpty()) {
                throw new IllegalArgumentException("Email content is required");
            }

            // Create a basic email context
            EmailReplyService.EmailContext context = EmailReplyService.EmailContext.createBasic(
                    "Email Subject",
                    emailContent,
                    "Unknown Sender"
            );

            String generatedReply = emailReplyService.generateEmailReply(context, tone);
            log.info("Generated reply length: {}", generatedReply.length());

            Map<String, String> response = new HashMap<>();
            // Include both keys for compatibility
            response.put("generatedReply", generatedReply);
            response.put("reply", generatedReply); // Add this for frontend compatibility
            response.put("status", "success");
            
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            log.error("Error generating reply", e);
            Map<String, String> errorResponse = new HashMap<>();
            errorResponse.put("error", e.getMessage());
            errorResponse.put("status", "error");
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                               .body(errorResponse);
        }
    }
}
