import { MEDIA_ACTIONS, type MediaAction } from "./capabilities";
import { oneOf, params } from "./schema";
import { defineSkill, done } from "./skill";

const MESSAGES: Record<MediaAction, string> = {
  "play-pause": "Paused or played your media.",
  next: "Skipped to the next track.",
  previous: "Went back a track.",
  stop: "Stopped your media.",
};

export const mediaControl = defineSkill({
  name: "media-control",
  group: "media-windows",
  description:
    "Control whatever is playing (music or video): play or pause, next track, previous track, stop.",
  examples: ["Pause the music", "Play", "Next song", "Previous track"],
  params: params({ action: oneOf(MEDIA_ACTIONS) }),
  run: async ({ action }, ctx) => {
    await ctx.keys.media(action);
    return done(MESSAGES[action]);
  },
});
