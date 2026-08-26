package com.typingtug;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class TugApplication {
  public static void main(String[] args) { SpringApplication.run(TugApplication.class, args); }
}
