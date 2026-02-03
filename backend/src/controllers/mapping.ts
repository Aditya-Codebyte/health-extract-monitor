import type { Request, Response, NextFunction } from 'express';
import * as mappingRepo from '../repositories/mapping.js';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/response.js';
import type { TestNameMappingResponse, CreateTestNameMappingDto } from '../types/index.js';

function toMappingResponse(mapping: {
  id: string;
  source_test_name: string;
  target_loinc_code: string | null;
  target_canonical_id: string | null;
  confirmed_by_user: boolean;
  auto_matched: boolean;
  confidence: number | null;
  created_at: Date;
}): TestNameMappingResponse {
  return {
    id: mapping.id,
    sourceTestName: mapping.source_test_name,
    targetLoincCode: mapping.target_loinc_code,
    targetCanonicalId: mapping.target_canonical_id,
    confirmedByUser: mapping.confirmed_by_user,
    autoMatched: mapping.auto_matched,
    confidence: mapping.confidence,
    createdAt: mapping.created_at.toISOString(),
  };
}

export async function getMappings(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const mappings = await mappingRepo.findMappingsByAccountId(accountId);
    sendSuccess(res, { mappings: mappings.map(toMappingResponse) });
  } catch (error) {
    next(error);
  }
}

export async function createMapping(
  req: Request<unknown, unknown, CreateTestNameMappingDto>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const mapping = await mappingRepo.createMapping(accountId, {
      source_test_name: req.body.source_test_name,
      target_loinc_code: req.body.target_loinc_code,
      target_canonical_id: req.body.target_canonical_id,
      confirmed_by_user: true,
      auto_matched: false,
      confidence: req.body.confidence,
    });
    sendCreated(res, toMappingResponse(mapping));
  } catch (error) {
    next(error);
  }
}

export async function deleteMapping(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { id } = req.params;
    await mappingRepo.deleteMapping(id, accountId);
    sendNoContent(res);
  } catch (error) {
    next(error);
  }
}

export async function getSuggestions(
  req: Request<unknown, unknown, unknown, { testName?: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { testName } = req.query;
    if (!testName) {
      sendSuccess(res, { suggestions: [] });
      return;
    }

    // Look up LOINC suggestions
    const loincMatch = await mappingRepo.lookupLoinc(testName);

    const suggestions = [];
    if (loincMatch) {
      suggestions.push({
        sourceTestName: testName,
        suggestedLoincCode: loincMatch.loinc_num,
        suggestedLoincName: loincMatch.shortname,
        suggestedCanonicalKey: null,
        suggestedCanonicalName: null,
        confidence: loincMatch.similarity,
      });
    }

    sendSuccess(res, { suggestions });
  } catch (error) {
    next(error);
  }
}

export async function confirmSuggestion(
  req: Request<
    unknown,
    unknown,
    { sourceTestName: string; targetLoincCode?: string; targetCanonicalId?: string }
  >,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const accountId = req.user!.userId;
    const { sourceTestName, targetLoincCode, targetCanonicalId } = req.body;

    const mapping = await mappingRepo.createMapping(accountId, {
      source_test_name: sourceTestName,
      target_loinc_code: targetLoincCode,
      target_canonical_id: targetCanonicalId,
      confirmed_by_user: true,
      auto_matched: false,
      confidence: 1.0,
    });

    sendCreated(res, toMappingResponse(mapping));
  } catch (error) {
    next(error);
  }
}
