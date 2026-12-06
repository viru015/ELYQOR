-- V2__voice_interview_support.sql
-- Adds interview_mode to interviews and tables for real-time voice sessions and transcripts.

ALTER TABLE interviews
    ADD COLUMN interview_mode VARCHAR(20) NOT NULL DEFAULT 'TEXT'
        CHECK (interview_mode IN ('TEXT', 'VOICE')),
    ADD COLUMN voice_provider VARCHAR(50),
    ADD COLUMN voice_model VARCHAR(100);

CREATE TABLE voice_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    interview_id UUID NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(50) NOT NULL DEFAULT 'gemini-live',
    model VARCHAR(100) NOT NULL,
    voice VARCHAR(50) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'CREATED'
        CHECK (status IN ('CREATED', 'ACTIVE', 'ENDED', 'EXPIRED', 'FAILED')),
    realtime_session_id VARCHAR(255),
    ephemeral_expires_at TIMESTAMP WITH TIME ZONE,
    started_at TIMESTAMP WITH TIME ZONE,
    ended_at TIMESTAMP WITH TIME ZONE,
    duration_limit_seconds INTEGER NOT NULL CHECK (duration_limit_seconds > 0),
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_voice_sessions_interview_id ON voice_sessions(interview_id);
CREATE INDEX idx_voice_sessions_user_id ON voice_sessions(user_id);
CREATE UNIQUE INDEX uq_voice_sessions_active_interview
    ON voice_sessions(interview_id)
    WHERE status IN ('CREATED', 'ACTIVE');

CREATE TABLE voice_transcript_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    interview_id UUID NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
    voice_session_id UUID NOT NULL REFERENCES voice_sessions(id) ON DELETE CASCADE,
    question_id UUID REFERENCES questions(id) ON DELETE SET NULL,
    speaker VARCHAR(20) NOT NULL CHECK (speaker IN ('AI', 'CANDIDATE', 'SYSTEM')),
    transcript_text TEXT NOT NULL,
    realtime_item_id VARCHAR(255),
    sequence_index INTEGER NOT NULL,
    is_final BOOLEAN NOT NULL DEFAULT TRUE,
    spoken_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_voice_transcript_session_seq UNIQUE (voice_session_id, sequence_index)
);

CREATE INDEX idx_voice_transcript_interview_seq
    ON voice_transcript_entries(interview_id, sequence_index);
CREATE INDEX idx_voice_transcript_session_id
    ON voice_transcript_entries(voice_session_id);
