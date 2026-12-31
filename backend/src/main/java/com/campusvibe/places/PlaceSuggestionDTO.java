package com.campusvibe.places;

/** One place Google suggests. The address is empty when Google gave none. */
public record PlaceSuggestionDTO(String placeId, String name, String address) {}
