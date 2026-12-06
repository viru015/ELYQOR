-- V3__add_criteria_json_to_answers.sql
-- Add criteria_json column to answers table for structured evaluation criteria.
-- interview_mode is added by V2__voice_interview_support.sql (integration/complete branch).

ALTER TABLE answers
    ADD COLUMN criteria_json TEXT NOT NULL DEFAULT '{}';

CREATE INDEX idx_answers_criteria_json ON answers(criteria_json);
