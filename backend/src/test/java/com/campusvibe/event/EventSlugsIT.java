package com.campusvibe.event;

import com.campusvibe.AbstractIntegrationTest;
import com.campusvibe.search.SearchIndexService;
import db.migrations.V54__add_event_slugs;
import org.flywaydb.core.api.migration.Context;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import javax.sql.DataSource;
import java.time.Instant;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class EventSlugsIT extends AbstractIntegrationTest {
    @Autowired EventService service;
    @Autowired DataSource dataSource;
    @MockitoBean EventSlugGenerator generator;
    @MockitoBean SearchIndexService searchIndex;

    private Event draft() {
        var event = new Event();
        event.setTitle("Trivia Night");
        event.setDateTime(Instant.parse("2027-01-10T18:00:00Z"));
        event.setEndTime(Instant.parse("2027-01-10T20:00:00Z"));
        return event;
    }

    @Test
    void createsLooksUpAndKeepsSlugAfterTitleAndDateChanges() throws Exception {
        createClub("trivia", "Trivia");
        when(generator.generate(anyString())).thenReturn("trivia-night-abc123");
        EventDTO created = service.create(draft(), "trivia", null);
        mockMvc.perform(get("/api/v1/events/by-slug/" + created.slug()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(created.id()))
                .andExpect(jsonPath("$.slug").value(created.slug()));
        EventDTO edited = service.update(created.id(), new EventUpdateRequest(
                "New title", null, Instant.parse("2027-02-10T18:00:00Z"),
                Instant.parse("2027-02-10T20:00:00Z"), null, null, null,
                java.util.List.of(), java.util.List.of(), null, null, null, null, null, null, null, null, null), Set.of(), Set.of(), false, null);
        assertThat(edited.slug()).isEqualTo(created.slug());
        assertThat(service.getBySlug(created.slug()).title()).isEqualTo("New title");
        mockMvc.perform(get("/api/v1/events/" + created.id())).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/events/by-slug/missing-abc123"))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/events/by-slug/other-title-abc123"))
                .andExpect(status().isNotFound());
    }

    @Test
    void concurrentIdenticalCandidatesRetryAfterTheWinnerCommits() throws Exception {
        createClub("trivia", "Trivia");
        var bothGenerating = new CountDownLatch(2);
        var calls = new AtomicInteger();
        when(generator.generate(anyString())).thenAnswer(invocation -> {
            if (calls.incrementAndGet() <= 2) {
                bothGenerating.countDown();
                if (!bothGenerating.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Creator stalled");
                return "trivia-night-abc123";
            }
            return "trivia-night-def456";
        });
        var first = CompletableFuture.supplyAsync(() -> service.create(draft(), "trivia", null));
        var second = CompletableFuture.supplyAsync(() -> service.create(draft(), "trivia", null));
        EventDTO a = first.get(20, TimeUnit.SECONDS);
        EventDTO b = second.get(20, TimeUnit.SECONDS);
        assertThat(a.id()).isNotEqualTo(b.id());
        assertThat(Set.of(a.slug(), b.slug())).containsExactlyInAnyOrder(
                "trivia-night-abc123", "trivia-night-def456");
        assertThat(eventRepository.count()).isEqualTo(2);
        assertThat(calls.get()).isEqualTo(3);
    }

    @Test
    void exhaustedCollisionsRollBackWithoutCreatingAnEvent() {
        createClub("trivia", "Trivia");
        when(generator.generate(anyString())).thenReturn("trivia-night-abc123");
        service.create(draft(), "trivia", null);
        assertThatThrownBy(() -> service.create(draft(), "trivia", null))
                .isInstanceOf(IllegalStateException.class);
        assertThat(eventRepository.count()).isEqualTo(1);
    }

    @Test
    void migrationBackfillsExistingRowsAndPreservesTheirRelations() throws Exception {
        // A transaction-local scratch schema; rollback leaves the shared IT database intact.
        try (var connection = dataSource.getConnection()) {
            connection.setAutoCommit(false);
            try {
                try (var sql = connection.createStatement()) {
                    sql.execute("CREATE SCHEMA event_slug_migration_test");
                    sql.execute("SET LOCAL search_path TO event_slug_migration_test");
                    sql.execute("CREATE TABLE events (id bigint PRIMARY KEY, title text NOT NULL)");
                    sql.execute("CREATE TABLE saved_events (event_id bigint REFERENCES events(id))");
                    sql.execute("INSERT INTO events VALUES (26, 'Café Night!'), (27, 'Café Night!'), (28, '🎉')");
                    sql.execute("INSERT INTO saved_events VALUES (26)");
                }
                Context context = mock(Context.class);
                when(context.getConnection()).thenReturn(connection);
                new V54__add_event_slugs().migrate(context);
                try (var sql = connection.createStatement();
                     var rows = sql.executeQuery("SELECT e.id, e.title, e.slug FROM events e ORDER BY id")) {
                    assertThat(rows.next()).isTrue();
                    assertThat(rows.getLong("id")).isEqualTo(26);
                    assertThat(rows.getString("title")).isEqualTo("Café Night!");
                    String first = rows.getString("slug");
                    assertThat(first).matches("cafe-night-[a-z0-9]{6}");
                    assertThat(rows.next()).isTrue();
                    assertThat(rows.getString("slug")).matches("cafe-night-[a-z0-9]{6}").isNotEqualTo(first);
                    assertThat(rows.next()).isTrue();
                    assertThat(rows.getString("slug")).matches("event-[a-z0-9]{6}");
                }
                try (var sql = connection.createStatement();
                     var rows = sql.executeQuery("SELECT event_id FROM saved_events")) {
                    assertThat(rows.next()).isTrue();
                    assertThat(rows.getLong(1)).isEqualTo(26);
                }
                try (var sql = connection.createStatement()) {
                    assertThatThrownBy(() -> sql.execute("INSERT INTO events (id, title) VALUES (29, 'Missing slug')"))
                            .isInstanceOf(java.sql.SQLException.class);
                }
            } finally {
                connection.rollback();
            }
        }
    }
}
