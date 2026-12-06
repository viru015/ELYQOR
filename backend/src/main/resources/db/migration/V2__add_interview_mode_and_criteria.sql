-- V2__add_interview_mode_and_criteria.sql
-- Add interview_mode column to interviews table
-- Add criteria_json column to answers table for structured evaluation criteria

ALTER TABLE interviews
    ADD COLUMN interview_mode VARCHAR(10) NOT NULL DEFAULT 'TEXT';

ALTER TABLE answers
    ADD COLUMN criteria_json TEXT NOT NULL DEFAULT '{}';

CREATE INDEX idx_interviews_interview_mode ON interviews(interview_mode);
