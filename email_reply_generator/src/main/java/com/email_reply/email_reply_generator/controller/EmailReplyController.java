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
@CrossOrigin(
    origins = "*",
    allowedHeaders = "*",
    methods = {RequestMethod.GET, RequestMethod.POST, RequestMethod.OPTIONS}
)
@Slf4j
public class EmailReplyController {

    @Autowired
    private EmailReplyService emailReplyService;

    @GetMapping("/health")
    public ResponseEntity<Map<String, String>> healthCheck() {
        Map<String, String> response = new HashMap<>();
        response.put("status", "up");
        response.put("timestamp", new java.util.Date().toString());
        return ResponseEntity.ok(response);
    }

    @PostMapping("/generate-reply")
    public ResponseEntity<EmailReplyResponse> generateReply(@RequestBody EmailReplyRequest request) {
        log.info("Received request to generate reply with tone: {}", request.getTone());
        try {
            // Create a basic email context from the request
            EmailReplyService.EmailContext context = EmailReplyService.EmailContext.createBasic(
                    "Email Subject", // Subject would ideally be parsed from the content
                    request.getContent(),
                    "Unknown Sender" // Sender would ideally be parsed from the content
            );

            String generatedReply = emailReplyService.generateEmailReply(context, request.getTone());

            return ResponseEntity.ok(new EmailReplyResponse(generatedReply));
        } catch (Exception e) {
            log.error("Error generating reply", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                               .body(new EmailReplyResponse("Error generating reply: " + e.getMessage()));
        }
    }
}
