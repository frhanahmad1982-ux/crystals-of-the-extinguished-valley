import { describe, expect, it } from "vitest";

import {
  attackForLevel,
  collectCrystal,
  collectHerb,
  crystalsCollected,
  gainXp,
  maxHpForLevel,
  newQuest,
  objective,
  recordKill,
  shrineStatus,
  talkToElder,
  xpForLevel,
} from "@/game/rules";
import { newGame, parseSave, toSave } from "@/game/state";

function questAt(stage: ReturnType<typeof newQuest>["stage"]) {
  return { ...newQuest(), stage };
}

describe("quest chain", () => {
  it("starts by talking to the elder, then asks for 5 moon herbs", () => {
    const q = newQuest();
    expect(collectHerb(q, 0)).toBe("ignored");
    expect(talkToElder(q)).toBe(true);
    expect(q.stage).toBe("herbs");
    for (const id of [0, 1, 2, 3]) expect(collectHerb(q, id)).toBe("collected");
    expect(collectHerb(q, 3)).toBe("ignored");
    expect(objective(q).progress).toBe("4/5");
    expect(collectHerb(q, 4)).toBe("completed");
    expect(q.stage).toBe("slimes");
  });

  it("needs 4 slimes before the first crystal, and only slimes count", () => {
    const q = questAt("slimes");
    expect(recordKill(q, "skeleton")).toBe(false);
    expect(q.kills).toBe(0);
    for (let i = 0; i < 3; i++) expect(recordKill(q, "slime")).toBe(false);
    expect(collectCrystal(q, 0)).toBe(false);
    expect(recordKill(q, "slime")).toBe(true);
    expect(q.stage).toBe("crystal1");
    expect(collectCrystal(q, 0)).toBe(true);
    expect(q.stage).toBe("skeletons");
    expect(crystalsCollected(q.stage)).toBe(1);
  });

  it("needs 3 skeletons then 3 spirits for the second and third crystals", () => {
    const q = questAt("skeletons");
    for (let i = 0; i < 3; i++) recordKill(q, "skeleton");
    expect(q.stage).toBe("crystal2");
    expect(collectCrystal(q, 1)).toBe(true);
    expect(q.stage).toBe("spirits");
    for (let i = 0; i < 3; i++) recordKill(q, "spirit");
    expect(q.stage).toBe("crystal3");
    expect(collectCrystal(q, 2)).toBe(true);
    expect(q.stage).toBe("boss");
    expect(crystalsCollected(q.stage)).toBe(3);
  });

  it("never lets a crystal be taken out of order", () => {
    const q = questAt("crystal1");
    expect(shrineStatus(q, 1)).toBe("locked");
    expect(collectCrystal(q, 1)).toBe(false);
    expect(collectCrystal(q, 2)).toBe(false);
    expect(q.stage).toBe("crystal1");
    collectCrystal(q, 0);
    expect(shrineStatus(q, 0)).toBe("taken");
    expect(collectCrystal(q, 0)).toBe(false);
  });

  it("ends when the Shadow King falls", () => {
    const q = questAt("boss");
    expect(recordKill(q, "spirit")).toBe(false);
    expect(recordKill(q, "boss")).toBe(true);
    expect(q.stage).toBe("won");
  });
});

describe("levelling", () => {
  it("raises max health and attack on level up", () => {
    const p = { level: 1, xp: 0 };
    expect(gainXp(p, xpForLevel(1) - 1)).toBe(0);
    expect(gainXp(p, 1)).toBe(1);
    expect(p).toEqual({ level: 2, xp: 0 });
    expect(maxHpForLevel(2)).toBeGreaterThan(maxHpForLevel(1));
    expect(attackForLevel(2)).toBeGreaterThan(attackForLevel(1));
  });
});

describe("saving", () => {
  it("round-trips progress and rejects broken data", () => {
    const s = newGame(null);
    s.quest.stage = "skeletons";
    s.quest.kills = 2;
    s.quest.herbs = [0, 1, 2, 3, 4];
    s.player.level = 3;
    s.player.coins = 17;
    s.player.potions = 4;
    s.totalKills = 9;
    const save = parseSave(JSON.parse(JSON.stringify(toSave(s))));
    expect(save).not.toBeNull();
    const loaded = newGame(save);
    expect(loaded.quest).toEqual(s.quest);
    expect(loaded.player.level).toBe(3);
    expect(loaded.player.coins).toBe(17);
    expect(loaded.player.potions).toBe(4);
    expect(loaded.totalKills).toBe(9);
    expect(parseSave({ v: 1, stage: "nonsense" })).toBeNull();
    expect(parseSave("oops")).toBeNull();
  });
});
