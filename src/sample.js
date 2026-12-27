const moments = [
  {
    phase: "Preparation",
    rating: 4,
    observation: "You turn your hitting shoulder back before your hand rises.",
    cue: "Keep that early turn.",
  },
  {
    phase: "Turn and swing",
    rating: 3,
    observation:
      "Your upper arm starts forward while your chest still faces sideways.",
    cue: "Start opening your chest as your elbow rises.",
  },
  {
    phase: "Overhead reach",
    rating: 2,
    observation:
      "At the highest visible point, your hand is behind your head and you lean back.",
    cue: "Reach up just in front of your hitting shoulder.",
  },
  {
    phase: "Finish and recovery",
    rating: 4,
    observation: "You finish upright and return both hands to ready position.",
    cue: "Keep that balanced finish.",
  },
];
export const sample = {
  title: "Sample review · Shadow Training",
  score: 65,
  breakdown: moments,
  moments,
  summary:
    "Illustrative example. Keep the early shoulder turn and balanced finish.",
  priority: "Overhead reach",
  why: "Reaching behind you can make it harder to move forward after the swing.",
  drill:
    "Do five slow swings without a racket, pausing at the top. Then do five continuous swings with the same reach.",
  check:
    "Film from your hitting side. Look for your hand just ahead of your shoulder without leaning back in four of five swings.",
};
