// shows what went wrong, right where it happened. nothing when there's no problem.
export function ProblemText({ message }: { readonly message: string | null }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" style={{ fontWeight: 600 }}>
      {message}
    </p>
  );
}
