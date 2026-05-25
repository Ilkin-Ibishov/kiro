import { PawnData, SkillData, SkillType, Passion, PawnState, WorkType } from '../config/types';
import { TRAIT_POOL, FIRST_NAMES, LAST_NAMES, NICKNAMES } from '../config/traits.data';
import { Random } from '../utils/Random';

/**
 * Generates randomized pawns with unique skills, traits, and identities
 */
export class PawnGenerator {
  private rng: Random;
  private usedNames: Set<string> = new Set();

  constructor(seed?: number) {
    this.rng = new Random(seed);
  }

  generate(x: number, y: number): PawnData {
    const name = this.generateName();
    const nickname = this.rng.pick(NICKNAMES);
    const age = this.rng.int(18, 55);
    const traits = this.rng.pickN(TRAIT_POOL, this.rng.int(2, 3));
    const skills = this.generateSkills();

    // Default work priorities (all at 3 = normal)
    const workPriorities: Record<WorkType, number> = {
      [WorkType.Firefight]: 1,
      [WorkType.Doctor]: 3,
      [WorkType.Cook]: 3,
      [WorkType.Hunt]: 3,
      [WorkType.Construct]: 3,
      [WorkType.Grow]: 3,
      [WorkType.Mine]: 3,
      [WorkType.Haul]: 3,
      [WorkType.Clean]: 3,
      [WorkType.Research]: 3,
    };

    // Disable work types based on traits
    for (const trait of traits) {
      for (const disabled of trait.disabledWork) {
        workPriorities[disabled] = 0;
      }
    }

    return {
      id: `pawn_${Date.now()}_${this.rng.int(0, 9999)}`,
      name,
      nickname,
      age,
      traits,
      skills,
      needs: {
        hunger: this.rng.float(70, 100),
        rest: this.rng.float(70, 100),
        recreation: this.rng.float(50, 80),
        mood: 65, // starts content
      },
      thoughts: [],
      state: PawnState.Idle,
      position: { x, y },
      workPriorities,
    };
  }

  private generateName(): string {
    let name: string;
    let attempts = 0;
    do {
      const first = this.rng.pick(FIRST_NAMES);
      const last = this.rng.pick(LAST_NAMES);
      name = `${first} ${last}`;
      attempts++;
    } while (this.usedNames.has(name) && attempts < 50);
    this.usedNames.add(name);
    return name;
  }

  private generateSkills(): SkillData[] {
    const skillTypes = Object.values(SkillType);
    const skills: SkillData[] = [];

    // Assign 1-2 skills with passions (these will be higher level)
    const passionCount = this.rng.int(1, 3);
    const passionSkills = this.rng.pickN(skillTypes, passionCount);

    for (const type of skillTypes) {
      let level: number;
      let passion: Passion;

      if (passionSkills.includes(type)) {
        passion = this.rng.chance(0.4) ? Passion.Major : Passion.Minor;
        level = this.rng.int(5, 12); // Passionate skills start higher
      } else {
        passion = Passion.None;
        level = this.rng.int(0, 7); // Other skills random low
      }

      skills.push({
        type,
        level,
        xp: 0,
        passion,
      });
    }

    return skills;
  }
}
