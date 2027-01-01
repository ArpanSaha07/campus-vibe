package com.campusvibe.instagram;

import com.campusvibe.event.Event;
import org.junit.jupiter.api.Test;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

/** Where an imported event links, and what its description says. */
class InstagramPublishServiceTest {

    private static InstagramSource source() {
        InstagramSource s = new InstagramSource();
        s.setHandle("dsignlabmcgill");
        return s;
    }

    @Test
    void aPostLinksToItselfForever() {
        InstagramStory post = new InstagramStory();
        post.setKind(InstagramStory.Kind.POST);
        post.setPermalink("https://www.instagram.com/p/Dew6xwqAR_K/");
        Event e = new Event();

        InstagramPublishService.sourceOf(source(), post).applyTo(e);

        assertThat(e.currentSourceUrl()).isEqualTo("https://www.instagram.com/p/Dew6xwqAR_K/");
    }

    @Test
    void aStoryLinksToItselfUntilItExpiresThenToTheProfile() {
        InstagramStory story = new InstagramStory();
        story.setKind(InstagramStory.Kind.STORY);
        story.setPermalink("https://www.instagram.com/stories/dsignlabmcgill/1/");
        Event live = new Event();
        Event expired = new Event();

        story.setExpiresAt(Instant.now().plusSeconds(3600));
        InstagramPublishService.sourceOf(source(), story).applyTo(live);
        story.setExpiresAt(Instant.now().minusSeconds(60));
        InstagramPublishService.sourceOf(source(), story).applyTo(expired);

        assertThat(live.currentSourceUrl()).isEqualTo("https://www.instagram.com/stories/dsignlabmcgill/1/");
        assertThat(expired.currentSourceUrl()).isEqualTo("https://www.instagram.com/dsignlabmcgill/");
    }

    @Test
    void aStoryResharingAPostFallsBackToThatPost() {
        InstagramStory story = new InstagramStory();
        story.setKind(InstagramStory.Kind.STORY);
        story.setPermalink("https://www.instagram.com/stories/dsignlabmcgill/1/");
        story.setFeedPostUrl("https://www.instagram.com/p/DfdvbFZt33X/");
        story.setExpiresAt(Instant.now().minusSeconds(60));
        Event e = new Event();

        InstagramPublishService.sourceOf(source(), story).applyTo(e);

        assertThat(e.currentSourceUrl()).isEqualTo("https://www.instagram.com/p/DfdvbFZt33X/");
    }

    @Test
    void aLinkThatIsNotInstagramsIsNeverKept() {
        InstagramStory post = new InstagramStory();
        post.setKind(InstagramStory.Kind.POST);
        post.setPermalink("https://instagram.com.example.org/p/x/");

        assertThat(InstagramPublishService.sourceOf(source(), post).url())
                .isEqualTo("https://www.instagram.com/dsignlabmcgill/");
    }

    @Test
    void aDraftKeepsTheDayAndLeavesOutWhatWasGuessed() {
        InstagramEventCandidate c = new InstagramEventCandidate();
        c.setTitle("Jazz Night");
        c.setDateTime(Instant.parse("2027-01-16T05:00:00Z"));
        c.setEndTime(Instant.parse("2027-01-17T04:59:00Z"));

        var dayOnly = InstagramPublishService.draftFields(c);
        assertThat(dayOnly.startDay()).hasToString("2027-01-16");
        assertThat(dayOnly.dateTime()).isNull();
        assertThat(dayOnly.endTime()).isNull();
        assertThat(dayOnly.price()).isNull();

        c.setStartTimeKnown(true);
        c.setEndTimeEstimated(true);
        var timed = InstagramPublishService.draftFields(c);
        assertThat(timed.startDay()).isNull();
        assertThat(timed.dateTime()).isEqualTo(c.getDateTime());
        assertThat(timed.endTime()).isNull();
        assertThat(timed.description()).isNull();
    }

    @Test
    void theDescriptionLeadsWithTheSummaryAndListsTheFacts() {
        InstagramEventCandidate c = new InstagramEventCandidate();
        c.setSummary("Dye your own tote with plants.");
        c.setDescription("Second natural dye workshop with the Outdoors Club.");
        c.setAudience("All McGill students");
        c.setCollaborators(new java.util.ArrayList<>(java.util.List.of("@mcgilloutdoorsclub")));
        c.setStartTimeKnown(true);

        String text = InstagramPublishService.composeDescription(c, true);

        assertThat(text).isEqualTo("""
                Dye your own tote with plants.

                Second natural dye workshop with the Outdoors Club.

                • For: All McGill students
                • With @mcgilloutdoorsclub""");
    }

    @Test
    void theOldCreditLineComesOffAndNothingElseDoes() {
        assertThat(InstagramPublishService.withoutCreditLine(
                "A hackathon.\n\n• Hosted by The Factory\n\nFrom @mcgillhacks's Instagram story."))
                .isEqualTo("A hackathon.\n\n• Hosted by The Factory");
        assertThat(InstagramPublishService.withoutCreditLine("From @a.b_c's Instagram post.")).isEmpty();
        String written = "From @mcgillhacks's Instagram story. Bring a laptop.";
        assertThat(InstagramPublishService.withoutCreditLine(written)).isEqualTo(written);
    }

    @Test
    void clubsAreMatchedByTheirInstagramLink() {
        assertThat(InstagramClubMatcher.instagramHandleOf(
                "{\"instagram\":\"https://instagram.com/DsignLabMcGill\",\"email\":\"\"}")).isEqualTo("dsignlabmcgill");
        assertThat(InstagramClubMatcher.instagramHandleOf("{\"instagram\": \"@CampusPhoto\"}")).isEqualTo("campusphoto");
        assertThat(InstagramClubMatcher.instagramHandleOf("{\"instagram\":\"\"}")).isNull();
    }
}
