import type { WorkflowTemplate } from '@shared/types';

/** The Vietnamese catalog overlay is a lazy chunk so other locales never download it. */
export async function localizeTemplates(templates: WorkflowTemplate[], locale: string | undefined): Promise<WorkflowTemplate[]> {
  if (locale !== 'vi-VN') return templates;
  try {
    const { localizeCanvasTemplateForVi } = await import('../i18n/vi/canvas-templates');
    return templates.map(localizeCanvasTemplateForVi);
  } catch (error) {
    console.warn('Vietnamese template copy failed to load; showing the catalog as received.', error);
    return templates;
  }
}
