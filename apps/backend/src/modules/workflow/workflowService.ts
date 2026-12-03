import { PoolClient } from 'pg';
import { StaffUser } from '@xyratech/shared-types/staff';
import { withSchoolDb } from '../../services/erpDb';
import { resolveSchoolEntitlements, WORKFLOW_MODULE_TO_FEATURE } from '../../services/entitlementService';

export interface WorkflowStepDef {
  stepIndex: number;
  stepName: string;
  assigneeRole: string;
  assigneeDepartment?: string;
  requireReasonOnReject?: boolean;
}

export interface WorkflowInstanceRow {
  id: string;
  school_id: string;
  workflow_code: string;
  module: string;
  entity_type: string;
  entity_id: string;
  title: string;
  summary: string;
  status: string;
  current_step_index: number;
  requester_id: string;
  requester_name: string;
  requester_role: string;
  department: string | null;
  priority: string;
  due_at: string | null;
  payload_json: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface WorkflowTaskRow {
  id: string;
  school_id: string;
  instance_id: string;
  step_index: number;
  step_name: string;
  assignee_role: string | null;
  assignee_department: string | null;
  assignee_user_id: string | null;
  delegated_to_user_id: string | null;
  status: string;
  decision_reason: string | null;
  comment: string | null;
  decided_by: string | null;
  decided_by_name: string | null;
  decided_at: string | null;
  due_at: string | null;
  created_at: string;
}

const DEFAULT_DEFINITIONS: Array<{
  code: string;
  name: string;
  module: string;
  steps: WorkflowStepDef[];
}> = [
  {
    code: 'LEAVE_APPROVAL',
    name: 'Staff Leave Approval',
    module: 'HR',
    steps: [
      { stepIndex: 0, stepName: 'Department / HOD Review', assigneeRole: 'HOD', requireReasonOnReject: true },
      { stepIndex: 1, stepName: 'Principal Approval', assigneeRole: 'PRINCIPAL', requireReasonOnReject: true },
    ],
  },
  {
    code: 'ATTENDANCE_CORRECTION',
    name: 'Attendance Correction Request',
    module: 'ACADEMICS',
    steps: [
      { stepIndex: 0, stepName: 'HOD Verification', assigneeRole: 'HOD', requireReasonOnReject: true },
      { stepIndex: 1, stepName: 'Principal Final Sign-off', assigneeRole: 'PRINCIPAL', requireReasonOnReject: true },
    ],
  },
  {
    code: 'FEE_CONCESSION',
    name: 'Fee Concession & Waiver',
    module: 'FINANCE',
    steps: [
      { stepIndex: 0, stepName: 'Finance Verification', assigneeRole: 'ADMINISTRATIVE_STAFF', requireReasonOnReject: true },
      { stepIndex: 1, stepName: 'Principal Authorisation', assigneeRole: 'PRINCIPAL', requireReasonOnReject: true },
    ],
  },
  {
    code: 'PURCHASE_REQUEST',
    name: 'Procurement & Purchase Order',
    module: 'INVENTORY',
    steps: [
      { stepIndex: 0, stepName: 'Admin Operations Check', assigneeRole: 'ADMINISTRATIVE_STAFF', requireReasonOnReject: true },
      { stepIndex: 1, stepName: 'Principal Approval', assigneeRole: 'PRINCIPAL', requireReasonOnReject: true },
      { stepIndex: 2, stepName: 'Management Budget Sign-off', assigneeRole: 'MANAGEMENT', requireReasonOnReject: true },
    ],
  },
  {
    code: 'PAYROLL_RUN',
    name: 'Monthly Payroll Approval',
    module: 'PAYROLL',
    steps: [
      { stepIndex: 0, stepName: 'Principal Verification', assigneeRole: 'PRINCIPAL', requireReasonOnReject: true },
      { stepIndex: 1, stepName: 'Management Final Approval', assigneeRole: 'MANAGEMENT', requireReasonOnReject: true },
    ],
  },
  {
    code: 'PARENT_SERVICE_REQUEST',
    name: 'Parent Service Request',
    module: 'COMMUNICATION',
    steps: [
      { stepIndex: 0, stepName: 'School Office Review', assigneeRole: 'ADMINISTRATIVE_STAFF', requireReasonOnReject: true },
    ],
  },
];

export async function ensureSchoolWorkflowDefinitions(
  client: PoolClient,
  schoolId: string
): Promise<void> {
  for (const def of DEFAULT_DEFINITIONS) {
    await client.query(
      `insert into workflow_definitions (school_id, code, name, module, version, is_active, steps_json, created_by)
       values ($1, $2, $3, $4, 1, true, $5::jsonb, 'SYSTEM')
       on conflict (school_id, code, version) do nothing`,
      [schoolId, def.code, def.name, def.module, JSON.stringify(def.steps)]
    );
  }
}

export async function recordDbAudit(
  client: PoolClient,
  actor: StaffUser,
  entry: {
    category: string;
    action: string;
    targetType: string;
    targetId: string;
    previousValue?: string;
    newValue?: string;
    reason?: string;
    ipAddress?: string;
  }
): Promise<void> {
  await client.query(
    `insert into erp_audit_logs
       (school_id, actor_id, actor_name, actor_role, category, action, target_type, target_id, previous_value, new_value, reason, ip_address)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [
      actor.schoolId,
      actor.id,
      actor.fullName,
      actor.role,
      entry.category,
      entry.action,
      entry.targetType,
      entry.targetId,
      entry.previousValue || null,
      entry.newValue || null,
      entry.reason || null,
      entry.ipAddress || null,
    ]
  );
}

export async function notifyRoleOrUser(
  client: PoolClient,
  schoolId: string,
  opts: {
    recipientUserId?: string | null;
    recipientRole?: string | null;
    category: string;
    title: string;
    message: string;
    linkPath?: string;
  }
): Promise<void> {
  await client.query(
    `insert into erp_notifications (school_id, recipient_user_id, recipient_role, category, title, message, link_path)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [
      schoolId,
      opts.recipientUserId || null,
      opts.recipientRole || null,
      opts.category,
      opts.title,
      opts.message,
      opts.linkPath || '/my-work',
    ]
  );
}

export async function submitWorkflowInstance(
  actor: StaffUser,
  input: {
    workflowCode: string;
    entityType: string;
    entityId: string;
    title: string;
    summary?: string;
    priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
    department?: string;
    payload?: Record<string, unknown>;
  }
) {
  return withSchoolDb(actor.schoolId, async (client) => {
    await ensureSchoolWorkflowDefinitions(client, actor.schoolId);

    const defRes = await client.query<{
      id: string;
      module: string;
      steps_json: WorkflowStepDef[];
    }>(
      `select id::text, module, steps_json
       from workflow_definitions
       where school_id = $1 and code = $2 and is_active = true
       order by version desc limit 1`,
      [actor.schoolId, input.workflowCode]
    );

    const def = defRes.rows[0];
    if (!def || !Array.isArray(def.steps_json) || def.steps_json.length === 0) {
      throw new Error(`No active workflow definition found for code ${input.workflowCode}`);
    }

    const mappedFeature = WORKFLOW_MODULE_TO_FEATURE[def.module.toUpperCase()];
    if (mappedFeature) {
      const ent = await resolveSchoolEntitlements(actor.schoolId, actor.role, {
        userId: actor.id,
        workspaceId: actor.workspaceId,
        designation: actor.designation,
      });
      if (!ent.ok || !ent.bundle.featureMap[mappedFeature]) {
        const err = new Error(
          `Workflow unavailable: the "${mappedFeature}" module is disabled for this school or workspace.`
        ) as Error & { statusCode?: number; code?: string };
        err.statusCode = 403;
        err.code = 'FEATURE_DISABLED';
        throw err;
      }
      if (ent.bundle.actionMap[mappedFeature] && !ent.bundle.actionMap[mappedFeature].create) {
        const err = new Error(
          `Workflow submission blocked: your workspace does not permit creating items in "${mappedFeature}".`
        ) as Error & { statusCode?: number; code?: string };
        err.statusCode = 403;
        err.code = 'ACTION_NOT_PERMITTED';
        throw err;
      }
    }

    const firstStep = def.steps_json[0];
    const dept = input.department || actor.department || null;

    const instRes = await client.query<WorkflowInstanceRow>(
      `insert into workflow_instances
         (school_id, definition_id, workflow_code, module, entity_type, entity_id, title, summary,
          status, current_step_index, requester_id, requester_name, requester_role, department, priority, payload_json)
       values ($1, $2, $3, $4, $5, $6, $7, $8, 'PENDING', 0, $9, $10, $11, $12, $13, $14::jsonb)
       returning *`,
      [
        actor.schoolId,
        def.id,
        input.workflowCode,
        def.module,
        input.entityType,
        input.entityId,
        input.title,
        input.summary || '',
        actor.id,
        actor.fullName,
        actor.role,
        dept,
        input.priority || 'NORMAL',
        JSON.stringify(input.payload || {}),
      ]
    );
    const instance = instRes.rows[0];

    const taskRes = await client.query<WorkflowTaskRow>(
      `insert into workflow_tasks
         (school_id, instance_id, step_index, step_name, assignee_role, assignee_department, status)
       values ($1, $2, $3, $4, $5, $6, 'PENDING')
       returning *`,
      [
        actor.schoolId,
        instance.id,
        firstStep.stepIndex,
        firstStep.stepName,
        firstStep.assigneeRole,
        firstStep.assigneeRole === 'HOD' ? dept : null,
      ]
    );
    const task = taskRes.rows[0];

    await client.query(
      `insert into workflow_history
         (school_id, instance_id, task_id, action, actor_id, actor_name, actor_role, comment)
       values ($1, $2, $3, 'SUBMITTED', $4, $5, $6, $7)`,
      [
        actor.schoolId,
        instance.id,
        task.id,
        actor.id,
        actor.fullName,
        actor.role,
        input.summary || 'Request submitted to central workflow engine.',
      ]
    );

    await notifyRoleOrUser(client, actor.schoolId, {
      recipientRole: firstStep.assigneeRole,
      category: 'Workflow',
      title: `New Approval Task: ${input.title}`,
      message: `${actor.fullName} submitted a ${input.workflowCode} request awaiting ${firstStep.stepName}.`,
    });

    await recordDbAudit(client, actor, {
      category: 'Workflow',
      action: 'WORKFLOW_SUBMITTED',
      targetType: input.entityType,
      targetId: instance.id,
      newValue: `${input.workflowCode}: ${input.title}`,
    });

    return { instance, task };
  });
}

function canActorActOnTask(actor: StaffUser, task: WorkflowTaskRow): boolean {
  if (task.assignee_user_id && task.assignee_user_id === actor.id) return true;
  if (task.delegated_to_user_id && task.delegated_to_user_id === actor.id) return true;
  if (task.assignee_role && task.assignee_role === actor.role) {
    if (
      actor.role === 'HOD' &&
      task.assignee_department &&
      actor.managedDepartment &&
      actor.managedDepartment.toLowerCase() !== task.assignee_department.toLowerCase()
    ) {
      return false;
    }
    return true;
  }
  return false;
}

export async function actOnWorkflowTask(
  actor: StaffUser,
  taskId: string,
  action: 'APPROVE' | 'REJECT' | 'RETURN' | 'DELEGATE',
  opts: {
    reason?: string;
    comment?: string;
    delegateToUserId?: string;
  }
) {
  if ((action === 'REJECT' || action === 'RETURN') && (!opts.reason || opts.reason.trim().length < 3)) {
    const err = new Error(`A written reason is required when choosing ${action}.`) as Error & {
      statusCode?: number;
      code?: string;
    };
    err.statusCode = 422;
    err.code = 'REASON_REQUIRED';
    throw err;
  }

  return withSchoolDb(actor.schoolId, async (client) => {
    const taskRes = await client.query<WorkflowTaskRow>(
      `select * from workflow_tasks where id = $1 and school_id = $2 for update`,
      [taskId, actor.schoolId]
    );
    const task = taskRes.rows[0];
    if (!task) {
      const err = new Error('Workflow task not found') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }

    if (task.status !== 'PENDING') {
      const err = new Error(`Task has already been processed (${task.status}). Duplicate actions are blocked.`) as Error & {
        statusCode?: number;
        code?: string;
      };
      err.statusCode = 409;
      err.code = 'DUPLICATE_WORKFLOW_ACTION';
      throw err;
    }

    if (!canActorActOnTask(actor, task)) {
      const err = new Error('You are not authorized to act on this workflow task.') as Error & {
        statusCode?: number;
        code?: string;
      };
      err.statusCode = 403;
      err.code = 'FORBIDDEN_WORKFLOW_ACTION';
      throw err;
    }

    const instRes = await client.query<WorkflowInstanceRow>(
      `select * from workflow_instances where id = $1 and school_id = $2 for update`,
      [task.instance_id, actor.schoolId]
    );
    const instance = instRes.rows[0];

    if (instance) {
      const mappedFeature = WORKFLOW_MODULE_TO_FEATURE[instance.module.toUpperCase()];
      if (mappedFeature) {
        const ent = await resolveSchoolEntitlements(actor.schoolId, actor.role, {
          userId: actor.id,
          workspaceId: actor.workspaceId,
          designation: actor.designation,
        });
        if (!ent.ok || !ent.bundle.featureMap[mappedFeature]) {
          const err = new Error(
            `Workflow task blocked: "${mappedFeature}" module is disabled for this school or workspace.`
          ) as Error & { statusCode?: number; code?: string };
          err.statusCode = 403;
          err.code = 'FEATURE_DISABLED';
          throw err;
        }
        if (action === 'APPROVE' && ent.bundle.actionMap[mappedFeature] && !ent.bundle.actionMap[mappedFeature].approve) {
          const err = new Error(
            `Your workspace does not permit approving workflows in "${mappedFeature}".`
          ) as Error & { statusCode?: number; code?: string };
          err.statusCode = 403;
          err.code = 'ACTION_NOT_PERMITTED';
          throw err;
        }
      }
    }

    if (action === 'DELEGATE') {
      if (!opts.delegateToUserId) {
        const err = new Error('delegateToUserId is required to delegate a task.') as Error & { statusCode?: number };
        err.statusCode = 422;
        throw err;
      }
      await client.query(
        `update workflow_tasks set delegated_to_user_id = $1, comment = $2 where id = $3`,
        [opts.delegateToUserId, opts.comment || null, task.id]
      );
      await client.query(
        `insert into workflow_history (school_id, instance_id, task_id, action, actor_id, actor_name, actor_role, reason, comment)
         values ($1, $2, $3, 'DELEGATED', $4, $5, $6, $7, $8)`,
        [actor.schoolId, instance.id, task.id, actor.id, actor.fullName, actor.role, opts.reason || null, opts.comment || null]
      );
      await notifyRoleOrUser(client, actor.schoolId, {
        recipientUserId: opts.delegateToUserId,
        category: 'Workflow',
        title: `Task Delegated to You: ${instance.title}`,
        message: `${actor.fullName} delegated "${task.step_name}" to you.`,
      });
      return { status: 'DELEGATED', instanceId: instance.id };
    }

    const nextTaskStatus =
      action === 'APPROVE' ? 'APPROVED' : action === 'REJECT' ? 'REJECTED' : 'RETURNED';

    await client.query(
      `update workflow_tasks
       set status = $1, decision_reason = $2, comment = $3, decided_by = $4, decided_by_name = $5, decided_at = now()
       where id = $6`,
      [nextTaskStatus, opts.reason || null, opts.comment || null, actor.id, actor.fullName, task.id]
    );

    await client.query(
      `insert into workflow_history (school_id, instance_id, task_id, action, actor_id, actor_name, actor_role, reason, comment)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        actor.schoolId,
        instance.id,
        task.id,
        nextTaskStatus,
        actor.id,
        actor.fullName,
        actor.role,
        opts.reason || null,
        opts.comment || null,
      ]
    );

    if (action === 'REJECT' || action === 'RETURN') {
      const nextInstStatus = action === 'REJECT' ? 'REJECTED' : 'RETURNED';
      await client.query(
        `update workflow_instances set status = $1, updated_at = now() where id = $2`,
        [nextInstStatus, instance.id]
      );
      await notifyRoleOrUser(client, actor.schoolId, {
        recipientUserId: instance.requester_id,
        category: 'Workflow',
        title: `Request ${nextInstStatus}: ${instance.title}`,
        message: `${actor.fullName} marked your request as ${nextInstStatus}. Reason: ${opts.reason}`,
      });
      await recordDbAudit(client, actor, {
        category: 'Workflow',
        action: `WORKFLOW_${nextInstStatus}`,
        targetType: instance.entity_type,
        targetId: instance.id,
        reason: opts.reason,
        newValue: nextInstStatus,
      });
      return { status: nextInstStatus, instanceId: instance.id };
    }

    // APPROVE: check if there is a next step in the definition
    const defRes = await client.query<{ steps_json: WorkflowStepDef[] }>(
      `select steps_json from workflow_definitions
       where school_id = $1 and code = $2 and is_active = true
       order by version desc limit 1`,
      [actor.schoolId, instance.workflow_code]
    );
    const steps = defRes.rows[0]?.steps_json || [];
    const nextStep = steps.find((s) => s.stepIndex === task.step_index + 1);

    if (nextStep) {
      await client.query(
        `update workflow_instances set status = 'IN_REVIEW', current_step_index = $1, updated_at = now() where id = $2`,
        [nextStep.stepIndex, instance.id]
      );
      await client.query(
        `insert into workflow_tasks (school_id, instance_id, step_index, step_name, assignee_role, assignee_department, status)
         values ($1, $2, $3, $4, $5, $6, 'PENDING')`,
        [
          actor.schoolId,
          instance.id,
          nextStep.stepIndex,
          nextStep.stepName,
          nextStep.assigneeRole,
          nextStep.assigneeRole === 'HOD' ? instance.department : null,
        ]
      );
      await notifyRoleOrUser(client, actor.schoolId, {
        recipientRole: nextStep.assigneeRole,
        category: 'Workflow',
        title: `Approval Required: ${instance.title}`,
        message: `${actor.fullName} approved ${task.step_name}. Now awaiting ${nextStep.stepName}.`,
      });
      return { status: 'IN_REVIEW', instanceId: instance.id };
    }

    await client.query(
      `update workflow_instances set status = 'APPROVED', updated_at = now() where id = $1`,
      [instance.id]
    );
    await notifyRoleOrUser(client, actor.schoolId, {
      recipientUserId: instance.requester_id,
      category: 'Workflow',
      title: `Request Approved: ${instance.title}`,
      message: `All approval steps completed by ${actor.fullName}.`,
    });
    await recordDbAudit(client, actor, {
      category: 'Workflow',
      action: 'WORKFLOW_APPROVED',
      targetType: instance.entity_type,
      targetId: instance.id,
      newValue: 'APPROVED',
    });
    return { status: 'APPROVED', instanceId: instance.id };
  });
}

export async function getMyWorkDashboard(actor: StaffUser) {
  return withSchoolDb(actor.schoolId, async (client) => {
    await ensureSchoolWorkflowDefinitions(client, actor.schoolId);

    const [tasksRes, instancesRes, defsRes, notifsRes] = await Promise.all([
      client.query<WorkflowTaskRow & { instance_title: string; workflow_code: string; module: string; requester_name: string; instance_status: string; priority: string }>(
        `select t.*, i.title as instance_title, i.workflow_code, i.module, i.requester_name, i.status as instance_status, i.priority
         from workflow_tasks t
         join workflow_instances i on i.id = t.instance_id
         where t.school_id = $1
         order by t.created_at desc
         limit 100`,
        [actor.schoolId]
      ),
      client.query<WorkflowInstanceRow>(
        `select * from workflow_instances where school_id = $1 order by updated_at desc limit 100`,
        [actor.schoolId]
      ),
      client.query(
        `select id::text, code, name, module, version, is_active, steps_json
         from workflow_definitions where school_id = $1 and is_active = true order by code`,
        [actor.schoolId]
      ),
      client.query(
        `select * from erp_notifications
         where school_id = $1 and (recipient_user_id = $2 or recipient_role = $3)
         order by created_at desc limit 40`,
        [actor.schoolId, actor.id, actor.role]
      ),
    ]);

    const allTasks = tasksRes.rows;
    const allInstances = instancesRes.rows;

    const pendingApprovals = allTasks.filter(
      (t) => t.status === 'PENDING' && canActorActOnTask(actor, t)
    );
    const delegatedTasks = allTasks.filter(
      (t) => t.delegated_to_user_id === actor.id && t.status === 'PENDING'
    );
    const completedByMe = allTasks.filter(
      (t) => t.decided_by === actor.id && t.status !== 'PENDING'
    );
    const submittedByMe = allInstances.filter((i) => i.requester_id === actor.id);
    const returnedToMe = submittedByMe.filter((i) => i.status === 'RETURNED');
    const rejectedByMeOrMine = submittedByMe.filter((i) => i.status === 'REJECTED');

    return {
      pendingApprovals,
      delegatedTasks,
      completedByMe,
      submittedByMe,
      returnedToMe,
      rejectedRequests: rejectedByMeOrMine,
      allSchoolInstances:
        actor.role === 'PRINCIPAL' || actor.role === 'MANAGEMENT' || actor.permissions.canApproveGovernanceRequests
          ? allInstances
          : submittedByMe,
      definitions: defsRes.rows,
      notifications: notifsRes.rows,
    };
  });
}

export async function getWorkflowInstanceDetail(actor: StaffUser, instanceId: string) {
  return withSchoolDb(actor.schoolId, async (client) => {
    const [instRes, tasksRes, histRes] = await Promise.all([
      client.query<WorkflowInstanceRow>(
        `select * from workflow_instances where id = $1 and school_id = $2`,
        [instanceId, actor.schoolId]
      ),
      client.query<WorkflowTaskRow>(
        `select * from workflow_tasks where instance_id = $1 and school_id = $2 order by step_index asc, created_at asc`,
        [instanceId, actor.schoolId]
      ),
      client.query(
        `select * from workflow_history where instance_id = $1 and school_id = $2 order by created_at asc`,
        [instanceId, actor.schoolId]
      ),
    ]);
    if (!instRes.rows[0]) return null;
    return {
      instance: instRes.rows[0],
      tasks: tasksRes.rows,
      history: histRes.rows,
    };
  });
}

export async function withdrawWorkflowInstance(
  actor: StaffUser,
  instanceId: string,
  reason?: string
) {
  return withSchoolDb(actor.schoolId, async (client) => {
    const instRes = await client.query<WorkflowInstanceRow>(
      `select * from workflow_instances where id = $1 and school_id = $2 for update`,
      [instanceId, actor.schoolId]
    );
    const inst = instRes.rows[0];
    if (!inst) {
      const err = new Error('Workflow instance not found') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }
    if (inst.requester_id !== actor.id) {
      const err = new Error('Only the original requester can withdraw this request.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 403;
      throw err;
    }
    if (!['PENDING', 'IN_REVIEW', 'RETURNED'].includes(inst.status)) {
      const err = new Error(`Cannot withdraw a request in ${inst.status} state.`) as Error & {
        statusCode?: number;
      };
      err.statusCode = 409;
      throw err;
    }

    await client.query(
      `update workflow_instances set status = 'WITHDRAWN', updated_at = now() where id = $1`,
      [inst.id]
    );
    await client.query(
      `update workflow_tasks set status = 'WITHDRAWN' where instance_id = $1 and status = 'PENDING'`,
      [inst.id]
    );
    await client.query(
      `insert into workflow_history (school_id, instance_id, action, actor_id, actor_name, actor_role, reason)
       values ($1, $2, 'WITHDRAWN', $3, $4, $5, $6)`,
      [actor.schoolId, inst.id, actor.id, actor.fullName, actor.role, reason || 'Withdrawn by requester']
    );
    return { status: 'WITHDRAWN', instanceId: inst.id };
  });
}

export async function resubmitWorkflowInstance(
  actor: StaffUser,
  instanceId: string,
  comment?: string
) {
  return withSchoolDb(actor.schoolId, async (client) => {
    const instRes = await client.query<WorkflowInstanceRow>(
      `select * from workflow_instances where id = $1 and school_id = $2 for update`,
      [instanceId, actor.schoolId]
    );
    const inst = instRes.rows[0];
    if (!inst) {
      const err = new Error('Workflow instance not found') as Error & { statusCode?: number };
      err.statusCode = 404;
      throw err;
    }
    if (inst.requester_id !== actor.id) {
      const err = new Error('Only the requester can resubmit a returned request.') as Error & {
        statusCode?: number;
      };
      err.statusCode = 403;
      throw err;
    }
    if (inst.status !== 'RETURNED') {
      const err = new Error('Only RETURNED requests can be resubmitted.') as Error & { statusCode?: number };
      err.statusCode = 409;
      throw err;
    }

    const defRes = await client.query<{ steps_json: WorkflowStepDef[] }>(
      `select steps_json from workflow_definitions where school_id = $1 and code = $2 and is_active = true order by version desc limit 1`,
      [actor.schoolId, inst.workflow_code]
    );
    const firstStep = defRes.rows[0]?.steps_json?.[0];
    if (!firstStep) throw new Error('Workflow definition missing');

    await client.query(
      `update workflow_instances set status = 'PENDING', current_step_index = 0, updated_at = now() where id = $1`,
      [inst.id]
    );
    const taskRes = await client.query<WorkflowTaskRow>(
      `insert into workflow_tasks (school_id, instance_id, step_index, step_name, assignee_role, assignee_department, status)
       values ($1, $2, $3, $4, $5, $6, 'PENDING') returning *`,
      [
        actor.schoolId,
        inst.id,
        firstStep.stepIndex,
        firstStep.stepName,
        firstStep.assigneeRole,
        firstStep.assigneeRole === 'HOD' ? inst.department : null,
      ]
    );
    await client.query(
      `insert into workflow_history (school_id, instance_id, task_id, action, actor_id, actor_name, actor_role, comment)
       values ($1, $2, $3, 'RESUBMITTED', $4, $5, $6, $7)`,
      [actor.schoolId, inst.id, taskRes.rows[0].id, actor.id, actor.fullName, actor.role, comment || 'Resubmitted after correction']
    );
    return { status: 'PENDING', instanceId: inst.id, task: taskRes.rows[0] };
  });
}
