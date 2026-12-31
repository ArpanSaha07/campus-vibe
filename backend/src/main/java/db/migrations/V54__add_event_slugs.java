package db.migrations;

import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

import java.security.SecureRandom;
import java.text.Normalizer;
import java.util.HashSet;
import java.util.Locale;

/** Schema backfill in Java so normalization matches creation, without extensions.
 * Keep this algorithm frozen with the migration, independent of future application changes.
 */
public class V54__add_event_slugs extends BaseJavaMigration {
    @Override
    public void migrate(Context context) throws Exception {
        var connection = context.getConnection();
        try (var ddl = connection.createStatement()) {
            ddl.execute("ALTER TABLE events ADD COLUMN slug varchar(47)");
        }
        var used = new HashSet<String>();
        var random = new SecureRandom();
        String alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
        try (var select = connection.createStatement();
             var rows = select.executeQuery("SELECT id, title FROM events ORDER BY id");
             var update = connection.prepareStatement("UPDATE events SET slug = ? WHERE id = ?")) {
            while (rows.next()) {
                String prefix = Normalizer.normalize(rows.getString("title"), Normalizer.Form.NFKD)
                        .replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT)
                        .replaceAll("['’]", "").replaceAll("[^a-z0-9]+", "-")
                        .replaceAll("^-|-$", "");
                if (prefix.length() > 40) {
                    int boundary = prefix.lastIndexOf('-', 40);
                    prefix = prefix.substring(0, boundary > 0 ? boundary : 40);
                }
                if (prefix.isEmpty()) prefix = "event";
                String slug = null;
                for (int attempt = 0; attempt < 10; attempt++) {
                    var candidate = new StringBuilder(prefix).append('-');
                    for (int i = 0; i < 6; i++) candidate.append(alphabet.charAt(random.nextInt(36)));
                    if (used.add(candidate.toString())) {
                        slug = candidate.toString();
                        break;
                    }
                }
                if (slug == null) throw new IllegalStateException("Could not backfill a unique event slug");
                update.setString(1, slug);
                update.setLong(2, rows.getLong("id"));
                update.executeUpdate();
            }
        }
        try (var ddl = connection.createStatement()) {
            ddl.execute("ALTER TABLE events ALTER COLUMN slug SET NOT NULL");
            ddl.execute("ALTER TABLE events ADD CONSTRAINT events_slug_key UNIQUE (slug)");
            ddl.execute("ALTER TABLE events ADD CONSTRAINT events_slug_format CHECK "
                    + "(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*-[a-z0-9]{6}$')");
        }
    }
}
