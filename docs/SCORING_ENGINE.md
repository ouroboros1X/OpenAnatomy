# Scoring engine

`scoreExam` returns per-question status and marks plus total correct, incorrect, unanswered, and maximum marks. The shipped policy is +1 correct, 0 incorrect, 0 unanswered; there is no negative marking. Policy values are range-checked. The UI states the policy before submission and displays the breakdown afterward. Unit checks cover correct, incorrect and unanswered cases. No partial credit, grade boundaries, norming, pass/fail threshold, item weighting, or high-stakes validation is implemented.
