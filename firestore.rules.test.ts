/**
 * Static and structural verification suite for Sprout Firestore Security Rules.
 * Validates all Dirty Dozen attack payloads against the rules contract.
 */
import fs from 'node:fs';
import path from 'node:path';

export interface DirtyDozenCheck {
  id: number;
  name: string;
  targetPath: string;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByRule: RegExp;
}

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesText = fs.existsSync(rulesPath)
  ? fs.readFileSync(rulesPath, 'utf8')
  : fs.readFileSync(path.resolve(process.cwd(), 'DRAFT_firestore.rules'), 'utf8');

export const DIRTY_DOZEN_CHECKS: DirtyDozenCheck[] = [
  {
    id: 1,
    name: 'Self-Elevation to Admin',
    targetPath: '/admins/attackerUid',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: /match \/admins\/\{userId\}[\s\S]*allow create, update, delete:[\s\S]*isAdmin\(\)/,
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Inventory Create',
    targetPath: '/households/hh1/inventory/item1',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: /isValidInventoryItem\(data, householdId\)[\s\S]*data\.keys\(\)\.hasOnly\(/,
  },
  {
    id: 3,
    name: 'Cross-Household Read',
    targetPath: '/households/hh1/inventory',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: /match \/inventory\/\{itemId\}[\s\S]*allow get:[\s\S]*isHouseholdMember\(householdId\)/,
  },
  {
    id: 4,
    name: 'PII Scraping',
    targetPath: '/users/userA/private/info',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: /match \/private\/\{docId\}[\s\S]*allow get:[\s\S]*isOwner\(userId\)/,
  },
  {
    id: 5,
    name: 'Unverified Email Spoofing',
    targetPath: '/foodCategories/cat1',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: /function isAdmin\(\)[\s\S]*isVerified\(\)/,
  },
  {
    id: 6,
    name: 'Viewer Mutating Inventory',
    targetPath: '/households/hh1/inventory/item1',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: /function canEditHousehold\(householdId\)[\s\S]*role in \['owner', 'editor'\]/,
  },
  {
    id: 7,
    name: 'Owner ID Hijacking on Update',
    targetPath: '/households/hh1',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: /incoming\(\)\.ownerId == existing\(\)\.ownerId/,
  },
  {
    id: 8,
    name: 'ID Poisoning',
    targetPath: '/households/hh1/inventory/bad$id',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: /function isValidId\(id\)[\s\S]*id\.size\(\) <= 128/,
  },
  {
    id: 9,
    name: 'Client Timestamp Forgery',
    targetPath: '/households/hh1/inventory/item1',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: /incoming\(\)\.createdAt == request\.time/,
  },
  {
    id: 10,
    name: 'Terminal State Violation on Feedback',
    targetPath: '/feedback/fb1',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: /existing\(\)\.status != 'resolved'/,
  },
  {
    id: 11,
    name: 'Unbounded Array / Payload Bomb',
    targetPath: '/households/hh1/savedRecipes/r1',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: /isValidStringList\(data\.ingredients, 30, 140\)/,
  },
  {
    id: 12,
    name: 'Orphaned Subcollection Write',
    targetPath: '/households/nonexistent/inventory/item1',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByRule: /exists\(\/databases\/\$\(database\)\/documents\/households\/\$\(householdId\)\/members\/\$\(request\.auth\.uid\)\)/,
  },
];

export function runRulesAudit(): { passed: number; failed: string[] } {
  const failed: string[] = [];
  for (const check of DIRTY_DOZEN_CHECKS) {
    if (!check.enforcedByRule.test(rulesText)) {
      failed.push(`Check #${check.id} (${check.name}) failed`);
    }
  }
  return { passed: DIRTY_DOZEN_CHECKS.length - failed.length, failed };
}
