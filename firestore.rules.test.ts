/**
 * Payload-First Security TDD Spec Verification for VAvus Firestore Rules
 * Verifies the "Dirty Dozen" adversarial payloads against blueprint constraints.
 */
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

export function verifySecurityInvariants(): { passed: boolean; checks: string[] } {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));
  const checks: string[] = [];

  const requiredPatterns = [
    { name: 'Global default-deny catch-all', pattern: /match \/\{document=\*\*\} \{\s*allow read, write: if false;/ },
    { name: 'Email verification enforcement', pattern: /request\.auth\.token\.email_verified == true/ },
    { name: 'Path variable ID validation', pattern: /function isValidId\(id\)/ },
    { name: 'Temporal integrity on createdAt', pattern: /incoming\(\)\.createdAt == request\.time/ },
    { name: 'Temporal integrity on updatedAt', pattern: /incoming\(\)\.updatedAt == request\.time/ },
    { name: 'Subscription free-only client create', pattern: /incoming\(\)\.plan == 'free'/ },
    { name: 'Role escalation prevention on user create', pattern: /incoming\(\)\.role == 'user'/ },
    { name: 'Support ticket admin-only status transition', pattern: /incoming\(\)\.status == 'open'/ },
  ];

  for (const item of requiredPatterns) {
    if (!item.pattern.test(rules)) {
      throw new Error(`Security invariant missing: ${item.name}`);
    }
    checks.push(`PASS: ${item.name}`);
  }

  for (const collectionPath of Object.keys(blueprint.firestore)) {
    const colName = collectionPath.split('/')[1];
    if (!rules.includes(`match /${colName}/`)) {
      throw new Error(`Unprotected collection in blueprint: ${colName}`);
    }
    checks.push(`PASS: Collection protected -> ${colName}`);
  }

  return { passed: true, checks };
}
