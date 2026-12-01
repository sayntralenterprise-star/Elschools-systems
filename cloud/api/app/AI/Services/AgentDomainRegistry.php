<?php

declare(strict_types=1);

namespace App\AI\Services;

use DomainException;

final class AgentDomainRegistry
{
    /** @var array<string, list<string>> */
    private const AGENT_ALLOWED_ROLES = [
        'academic' => ['desktop_primary', 'owner_director', 'admin_registrar', 'hod_dean', 'teacher_lecturer'],
        'finance' => ['desktop_primary', 'owner_director', 'bursar'],
        'admin' => ['desktop_primary', 'owner_director', 'admin_registrar', 'hod_dean', 'bursar', 'teacher_lecturer', 'caregiver'],
        'communication' => ['desktop_primary', 'owner_director', 'admin_registrar', 'hod_dean', 'bursar', 'teacher_lecturer', 'caregiver'],
        'teaching' => ['desktop_primary', 'owner_director', 'admin_registrar', 'hod_dean', 'teacher_lecturer', 'caregiver'],
        'reporting' => ['desktop_primary', 'owner_director', 'admin_registrar', 'hod_dean', 'auditor_readonly'],
    ];

    /** @var array<string, string> */
    private const DOMAIN_GUARDRAILS = [
        'early_childhood' => 'Warm developmental caregiver guidance; never diagnose medical or developmental conditions; strictly avoid child identifiers.',
        'primary' => 'Uganda Primary competency and PLE-aligned clarity; supportive instructional framing without inventing scores.',
        'secondary' => 'Uganda Secondary O-Level CBC (20% CA / 80% EoC) and A-Level UACE framing; advisory analysis only.',
        'higher_ed' => 'Senate-aligned credit unit and CGPA/standing advisory; never override prerequisite or graduation clearance rules.',
    ];

    public function assertRoleAllowed(string $agentCode, string $actorRole): void
    {
        if (! isset(self::AGENT_ALLOWED_ROLES[$agentCode])) {
            throw new DomainException("Unknown AI agent: {$agentCode}", 422);
        }
        if (! in_array($actorRole, self::AGENT_ALLOWED_ROLES[$agentCode], true)) {
            throw new DomainException(
                "Caller role '{$actorRole}' is not permitted to invoke the '{$agentCode}' agent.",
                403,
            );
        }
    }

    public function modelTierForAgent(string $agentCode): string
    {
        return in_array($agentCode, ['communication', 'admin'], true) ? 'fast' : 'reasoning';
    }

    public function buildSystemInstructions(string $agentCode, string $editionDomain): string
    {
        $guardrail = self::DOMAIN_GUARDRAILS[$editionDomain] ?? 'Advisory educational guidance.';

        return "EMP '{$agentCode}' advisory assistant ({$editionDomain}). {$guardrail} Use ONLY provided structured metrics and retrieved policy excerpts; never fabricate numbers; require human review.";
    }
}
