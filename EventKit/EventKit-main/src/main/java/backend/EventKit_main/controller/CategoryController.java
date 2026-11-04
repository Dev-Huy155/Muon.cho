package backend.EventKit_main.controller;

import backend.EventKit_main.entity.Category;
import backend.EventKit_main.repository.CategoryRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/categories")
public class CategoryController {
    private final CategoryRepository categoryRepository;
    public CategoryController(CategoryRepository categoryRepository) { this.categoryRepository = categoryRepository; }

    @GetMapping
    public ResponseEntity<List<Category>> getAll() { return ResponseEntity.ok(categoryRepository.findAll()); }
}
