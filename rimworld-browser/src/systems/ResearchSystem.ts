import { PawnData, SkillType } from '../config/types';
import { RESEARCH_PROJECTS, ResearchProject } from '../config/research.data';

/**
 * ResearchSystem: Manages the research tree, progress, and unlocks
 */
export class ResearchSystem {
  private completedResearch: Set<string> = new Set();
  private currentProject: string | null = null;
  private currentProgress: number = 0;

  /**
   * Get all available research projects (prerequisites met, not completed)
   */
  getAvailable(): ResearchProject[] {
    return Object.values(RESEARCH_PROJECTS).filter(project => {
      if (this.completedResearch.has(project.id)) return false;
      return project.prerequisites.every(prereq => this.completedResearch.has(prereq));
    });
  }

  /**
   * Get completed research
   */
  getCompleted(): string[] {
    return Array.from(this.completedResearch);
  }

  /**
   * Check if a specific research is completed
   */
  isCompleted(id: string): boolean {
    return this.completedResearch.has(id);
  }

  /**
   * Check if a specific thing is unlocked by research
   */
  isUnlocked(unlockId: string): boolean {
    for (const project of Object.values(RESEARCH_PROJECTS)) {
      if (project.unlocks.includes(unlockId) && !this.completedResearch.has(project.id)) {
        return false;
      }
    }
    // If no project gates it, it's available
    for (const project of Object.values(RESEARCH_PROJECTS)) {
      if (project.unlocks.includes(unlockId) && this.completedResearch.has(project.id)) {
        return true;
      }
    }
    // Not gated by any research = always available
    return true;
  }

  /**
   * Set current research project
   */
  setCurrentProject(projectId: string): boolean {
    const project = RESEARCH_PROJECTS[projectId];
    if (!project) return false;
    if (this.completedResearch.has(projectId)) return false;
    if (!project.prerequisites.every(p => this.completedResearch.has(p))) return false;

    this.currentProject = projectId;
    this.currentProgress = 0;
    return true;
  }

  getCurrentProject(): { project: ResearchProject; progress: number } | null {
    if (!this.currentProject) return null;
    const project = RESEARCH_PROJECTS[this.currentProject];
    if (!project) return null;
    return { project, progress: this.currentProgress };
  }

  /**
   * Add research progress (called when a pawn works at research bench)
   * @param pawn The researching pawn
   * @param ticks Game ticks of work
   * @returns true if research completed
   */
  addProgress(pawn: PawnData, ticks: number): boolean {
    if (!this.currentProject) return false;
    const project = RESEARCH_PROJECTS[this.currentProject];
    if (!project) return false;

    // Research speed based on intellectual skill
    const intellectSkill = pawn.skills.find(s => s.type === SkillType.Intellectual);
    const skillLevel = intellectSkill?.level ?? 0;
    const speedMultiplier = 1.0 + skillLevel * 0.12; // 12% faster per level

    const progressGained = ticks * speedMultiplier;
    this.currentProgress += progressGained;

    // Grant XP
    if (intellectSkill) {
      const xpRate = intellectSkill.passion === 2 ? 2.0 : intellectSkill.passion === 1 ? 1.5 : 1.0;
      intellectSkill.xp += ticks * xpRate;
      const xpNeeded = (intellectSkill.level + 1) * 100;
      if (intellectSkill.xp >= xpNeeded) {
        intellectSkill.xp -= xpNeeded;
        intellectSkill.level = Math.min(20, intellectSkill.level + 1);
      }
    }

    if (this.currentProgress >= project.cost) {
      this.completeResearch(this.currentProject);
      return true;
    }

    return false;
  }

  private completeResearch(projectId: string): void {
    this.completedResearch.add(projectId);
    this.currentProject = null;
    this.currentProgress = 0;
  }

  /**
   * Get progress percentage of current research
   */
  getProgressPercent(): number {
    if (!this.currentProject) return 0;
    const project = RESEARCH_PROJECTS[this.currentProject];
    if (!project) return 0;
    return Math.min(100, (this.currentProgress / project.cost) * 100);
  }

  /**
   * For save/load: serialize state
   */
  serialize(): { completed: string[]; current: string | null; progress: number } {
    return {
      completed: Array.from(this.completedResearch),
      current: this.currentProject,
      progress: this.currentProgress,
    };
  }

  /**
   * For save/load: restore state
   */
  deserialize(data: { completed: string[]; current: string | null; progress: number }): void {
    this.completedResearch = new Set(data.completed);
    this.currentProject = data.current;
    this.currentProgress = data.progress;
  }
}
