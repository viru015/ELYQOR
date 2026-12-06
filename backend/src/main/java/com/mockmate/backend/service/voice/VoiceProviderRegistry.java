package com.mockmate.backend.service.voice;

import com.mockmate.backend.exception.AiServiceException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

@Component
public class VoiceProviderRegistry {

    private final String configuredProvider;
    private final boolean allowLocalFallback;
    private final Map<String, VoiceProvider> providers = new LinkedHashMap<>();

    public VoiceProviderRegistry(
            GeminiLiveVoiceProvider geminiProvider,
            SelfHostedVoiceProvider selfHostedProvider,
            @Value("${voice.provider:gemini-live}") String configuredProvider,
            @Value("${voice.allow-local-fallback:false}") boolean allowLocalFallback) {
        this.configuredProvider = configuredProvider != null ? configuredProvider.trim().toLowerCase() : "gemini-live";
        this.allowLocalFallback = allowLocalFallback;
        providers.put(geminiProvider.getId(), geminiProvider);
        providers.put(selfHostedProvider.getId(), selfHostedProvider);
    }

    public String getConfiguredProviderId() {
        return configuredProvider;
    }

    public boolean isAllowLocalFallback() {
        return allowLocalFallback;
    }

    public VoiceProvider getProviderById(String id) {
        return providers.get(id);
    }

    public Map<String, VoiceProvider.ProviderAvailability> inspectAllProviders() {
        Map<String, VoiceProvider.ProviderAvailability> map = new LinkedHashMap<>();
        for (Map.Entry<String, VoiceProvider> e : providers.entrySet()) {
            map.put(e.getKey(), e.getValue().checkAvailability());
        }
        return map;
    }

    public ResolvedVoiceProvider resolveProvider(String requestedProviderId) {
        if ("disabled".equals(configuredProvider) && (requestedProviderId == null || requestedProviderId.isBlank())) {
            throw new AiServiceException("Voice interviews are disabled (VOICE_PROVIDER=disabled). Text interview mode remains available.");
        }

        String targetId = (requestedProviderId != null && !requestedProviderId.isBlank())
                ? requestedProviderId.trim().toLowerCase()
                : configuredProvider;

        VoiceProvider primary = providers.get(targetId);
        if (primary == null) {
            throw new IllegalArgumentException("Unsupported voice provider '" + targetId + "'. Supported: gemini-live, self-hosted.");
        }

        VoiceProvider.ProviderAvailability primaryStatus = primary.checkAvailability();
        if (primaryStatus.available()) {
            return new ResolvedVoiceProvider(primary, primaryStatus, false);
        }

        // Strict zero-cost-first rule: NEVER switch to a paid API.
        // Only fall back to self-hosted when explicitly allowed AND genuinely configured/available.
        if (allowLocalFallback && !"self-hosted".equals(targetId)) {
            VoiceProvider local = providers.get("self-hosted");
            VoiceProvider.ProviderAvailability localStatus = local.checkAvailability();
            if (localStatus.available()) {
                return new ResolvedVoiceProvider(local, localStatus, true);
            }
        }

        throw new AiServiceException(primaryStatus.statusReason()
                + " You can continue using Text Interview mode.");
    }

    public record ResolvedVoiceProvider(
            VoiceProvider provider,
            VoiceProvider.ProviderAvailability availability,
            boolean fallbackActivated
    ) {}
}
