package com.campusvibe.places;

import jakarta.validation.constraints.Size;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@Validated
@RequestMapping("/api/v1/places")
public class PlaceController {

    private final PlaceSuggestionService suggestions;

    public PlaceController(PlaceSuggestionService suggestions) {
        this.suggestions = suggestions;
    }

    /** For people who run the club: each request counts towards Google's bill. */
    @GetMapping("/suggestions")
    @PreAuthorize("@clubPermissionService.canManageClub(authentication, #clubId)")
    public List<PlaceSuggestionDTO> suggest(@RequestParam @Size(max = 200) String q,
                                            @RequestParam String clubId) {
        return suggestions.suggest(q);
    }
}
