package com.mockmate.backend.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.stereotype.Component;

/**
 * Validates database configuration at application startup.
 *
 * <p>In production ({@code APP_ENV=production}), the default datasource URL
 * pointing to localhost is rejected with a startup failure to prevent
 * deployment without a configured database. In development, the default is
 * allowed but a warning is logged.
 *
 * <p>The default datasource URL
 * {@code jdbc:postgresql://localhost:5432/mockmate} only works on a local
 * machine with PostgreSQL running. It must be replaced with a production
 * database URL (e.g., Neon PostgreSQL with {@code ?sslmode=require}) before
 * deploying to production.
 */
@Component
public class DataSourceSecurityValidator implements ApplicationListener<ApplicationReadyEvent> {

    private static final String DEFAULT_DATASOURCE_URL =
            "jdbc:postgresql://localhost:5432/mockmate";

    @Value("${spring.datasource.url:jdbc:postgresql://localhost:5432/mockmate}")
    private String datasourceUrl;

    @Value("${app.env:development}")
    private String appEnv;

    @Override
    public void onApplicationEvent(ApplicationReadyEvent event) {
        if ("production".equalsIgnoreCase(appEnv)
                && datasourceUrl.trim().equals(DEFAULT_DATASOURCE_URL)) {
            throw new IllegalStateException(
                    "INSECURE DATASOURCE URL: The default datasource URL "
                            + "must not be used in production. "
                            + "Set the DATASOURCE_URL environment variable to your "
                            + "production database (e.g., Neon PostgreSQL with "
                            + "?sslmode=require). Current value: " + datasourceUrl);
        }

        if (!"production".equalsIgnoreCase(appEnv)
                && datasourceUrl.trim().equals(DEFAULT_DATASOURCE_URL)) {
            System.err.println(
                    "WARNING: Using default datasource URL. This is acceptable for local "
                            + "development only. Set DATASOURCE_URL to your production database "
                            + "before deploying to production.");
        }
    }
}
