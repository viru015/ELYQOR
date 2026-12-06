-- V4__add_performance_indexes.sql
-- Composite and additional indexes for dashboard and reporting query performance.

-- Dashboard queries filter interviews by user_id + status; composite index avoids index merge.
CREATE INDEX IF NOT EXISTS idx_interviews_user_id_status ON interviews(user_id, status);

-- Progress-over-time queries group by completed_at.
CREATE INDEX IF NOT EXISTS idx_interviews_completed_at ON interviews(completed_at);

-- Weak-area queries filter answers by evaluation status and user.
CREATE INDEX IF NOT EXISTS idx_answers_evaluation_status ON answers(evaluation_status);

-- Report queries join answers by interview_id + evaluation_status.
CREATE INDEX IF NOT EXISTS idx_answers_interview_status ON answers(interview_id, evaluation_status);

-- Transcript queries by interview and sequence.
CREATE INDEX IF NOT EXISTS idx_voice_transcript_interview_seq ON voice_transcript_entries(interview_id, sequence_index);
