package com.email_reply.email_reply_generator.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.RequestMapping;

@Controller
public class SpaController {

    @RequestMapping(value = {"/", "/{path:[^\\.]*}", "/error"})
    public String forward() {
        return "forward:/index.html";
    }
}
