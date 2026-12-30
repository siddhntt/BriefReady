// Clickable 4-step progress indicator guiding users from paste to copy in order.
export const WORKFLOW_STEPS = [
  { id: 1, label: 'Paste message', shortHint: 'Hide email & phone' },
  { id: 2, label: 'Check brief', shortHint: 'Verify & fix labels' },
  { id: 3, label: 'Questions & blockers', shortHint: 'Prioritize what to ask' },
  { id: 4, label: 'Checklist & copy', shortHint: 'Track & send' },
];

export default function StepIndicator({ currentStep, maxStepVisited, hasReview, onSelectStep }) {
  return (
    <nav className="stepper" aria-label="BriefReady workflow steps">
      <ol className="stepper-list">
        {WORKFLOW_STEPS.map((step) => {
          const isCurrent = step.id === currentStep;
          const isCompleted =
            step.id < currentStep ||
            (hasReview && step.id === 1) ||
            (hasReview && step.id < maxStepVisited);
          const isClickable = hasReview && !isCurrent;

          return (
            <li
              key={step.id}
              className={`stepper-item${isCurrent ? ' is-current' : ''}${isCompleted ? ' is-done' : ''}`}
            >
              {isClickable ? (
                <button
                  type="button"
                  className="stepper-btn"
                  onClick={() => onSelectStep(step.id)}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  <span className="stepper-badge" aria-hidden="true">
                    {isCompleted ? '✓' : step.id}
                  </span>
                  <span className="stepper-text">
                    <span className="stepper-title">{step.label}</span>
                    <span className="stepper-hint">{step.shortHint}</span>
                  </span>
                </button>
              ) : (
                <div
                  className="stepper-btn is-static"
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  <span className="stepper-badge" aria-hidden="true">
                    {isCompleted && !isCurrent ? '✓' : step.id}
                  </span>
                  <span className="stepper-text">
                    <span className="stepper-title">{step.label}</span>
                    <span className="stepper-hint">{step.shortHint}</span>
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
