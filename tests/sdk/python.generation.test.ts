import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const ROOT_DIR = path.resolve(__dirname, '../..');
const OPENAPI_PATH = path.join(ROOT_DIR, 'openapi.yaml');
const SDK_DIR = path.join(ROOT_DIR, 'sdk', 'python');
const SCRIPT_PATH = path.join(ROOT_DIR, 'scripts', 'generate-sdk-python.mjs');

describe('Python Client SDK Generator & Drift Check', () => {
  beforeAll(() => {
    // Ensure python SDK is freshly generated before running assertions
    execSync(`node "${SCRIPT_PATH}"`, { cwd: ROOT_DIR, stdio: 'pipe' });
  });

  describe('OpenAPI Specification Integrity', () => {
    it('should have openapi.yaml present at root', () => {
      expect(fs.existsSync(OPENAPI_PATH)).toBe(true);
    });

    it('should contain required Fluxora streams and webhooks path definitions', () => {
      const content = fs.readFileSync(OPENAPI_PATH, 'utf-8');
      expect(content).toContain('/streams');
      expect(content).toContain('/streams/{id}');
      expect(content).toContain('/streams/{id}/cancel');
      expect(content).toContain('/streams/{id}/withdraw');
      expect(content).toContain('/webhooks');
      expect(content).toContain('/webhooks/{id}');
      expect(content).toContain('/webhooks/verify');
    });

    it('should define pagination and idempotency parameters', () => {
      const content = fs.readFileSync(OPENAPI_PATH, 'utf-8');
      expect(content).toContain('CursorParam');
      expect(content).toContain('LimitParam');
      expect(content).toContain('IdempotencyKeyHeader');
      expect(content).toContain('PaginationMeta');
    });
  });

  describe('SDK File Generation', () => {
    const requiredFiles = [
      'pyproject.toml',
      'README.md',
      'fluxora/__init__.py',
      'fluxora/client.py',
      'fluxora/models.py',
      'fluxora/pagination.py',
      'fluxora/idempotency.py',
      'fluxora/exceptions.py',
      'fluxora/streams.py',
      'fluxora/webhooks.py',
    ];

    it('should generate all required SDK files under sdk/python/', () => {
      for (const file of requiredFiles) {
        const filePath = path.join(SDK_DIR, file);
        expect(fs.existsSync(filePath), `Missing ${file}`).toBe(true);
        const stats = fs.statSync(filePath);
        expect(stats.size).toBeGreaterThan(50);
      }
    });
  });

  describe('CI Drift Check (--check flag)', () => {
    it('should pass drift check when SDK files match openapi.yaml', () => {
      const result = execSync(`node "${SCRIPT_PATH}" --check`, {
        cwd: ROOT_DIR,
        encoding: 'utf-8',
      });
      expect(result).toContain('SDK Drift Check PASSED');
    });

    it('should fail drift check when an SDK file is modified', () => {
      const testFile = path.join(SDK_DIR, 'fluxora', '__init__.py');
      const originalContent = fs.readFileSync(testFile, 'utf-8');

      try {
        // Temporarily introduce drift
        fs.writeFileSync(testFile, originalContent + '\n# DRIFT_TEST_LINE = True\n');

        expect(() => {
          execSync(`node "${SCRIPT_PATH}" --check`, {
            cwd: ROOT_DIR,
            stdio: 'pipe',
          });
        }).toThrow();
      } finally {
        // Restore original file
        fs.writeFileSync(testFile, originalContent);
      }
    });
  });

  describe('Python Client SDK Structure & NatSpec Compliance', () => {
    it('should export all primary public classes in __init__.py', () => {
      const content = fs.readFileSync(path.join(SDK_DIR, 'fluxora', '__init__.py'), 'utf-8');
      expect(content).toContain('FluxoraClient');
      expect(content).toContain('Stream');
      expect(content).toContain('Webhook');
      expect(content).toContain('CursorPaginator');
      expect(content).toContain('FluxoraError');
      expect(content).toContain('__all__');
    });

    it('should implement cursor pagination with limit, cursor, and direction in pagination.py', () => {
      const content = fs.readFileSync(path.join(SDK_DIR, 'fluxora', 'pagination.py'), 'utf-8');
      expect(content).toContain('class Page(Generic[T])');
      expect(content).toContain('class CursorPaginator(Generic[T])');
      expect(content).toContain('def pages(');
      expect(content).toContain('def items(');
      expect(content).toContain('has_next');
      expect(content).toContain('next_cursor');
    });

    it('should implement Idempotency-Key header injection and UUID validation in idempotency.py', () => {
      const content = fs.readFileSync(path.join(SDK_DIR, 'fluxora', 'idempotency.py'), 'utf-8');
      expect(content).toContain('Idempotency-Key');
      expect(content).toContain('generate_idempotency_key');
      expect(content).toContain('validate_idempotency_key');
      expect(content).toContain('prepare_idempotency_headers');
      expect(content).toContain('uuid.uuid4()');
    });

    it('should define structured exceptions in exceptions.py', () => {
      const content = fs.readFileSync(path.join(SDK_DIR, 'fluxora', 'exceptions.py'), 'utf-8');
      expect(content).toContain('class FluxoraError');
      expect(content).toContain('class APIError');
      expect(content).toContain('class NotFoundError');
      expect(content).toContain('class ValidationError');
      expect(content).toContain('class AuthenticationError');
      expect(content).toContain('class RateLimitError');
    });

    it('should provide streams resource methods in streams.py', () => {
      const content = fs.readFileSync(path.join(SDK_DIR, 'fluxora', 'streams.py'), 'utf-8');
      expect(content).toContain('class StreamsResource');
      expect(content).toContain('def list(');
      expect(content).toContain('def list_paginated(');
      expect(content).toContain('def get(');
      expect(content).toContain('def create(');
      expect(content).toContain('def cancel(');
      expect(content).toContain('def withdraw(');
    });

    it('should provide webhooks resource methods in webhooks.py', () => {
      const content = fs.readFileSync(path.join(SDK_DIR, 'fluxora', 'webhooks.py'), 'utf-8');
      expect(content).toContain('class WebhooksResource');
      expect(content).toContain('def list(');
      expect(content).toContain('def get(');
      expect(content).toContain('def create(');
      expect(content).toContain('def delete(');
      expect(content).toContain('def verify(');
    });

    it('should contain docstrings on classes and public functions', () => {
      const filesToTest = [
        'fluxora/client.py',
        'fluxora/models.py',
        'fluxora/pagination.py',
        'fluxora/idempotency.py',
        'fluxora/streams.py',
        'fluxora/webhooks.py',
      ];

      for (const file of filesToTest) {
        const content = fs.readFileSync(path.join(SDK_DIR, file), 'utf-8');
        expect(content, `${file} missing module docstring`).toMatch(/^"""[\s\S]+?"""/);
        expect(content, `${file} missing class/function docstrings`).toContain('"""');
      }
    });
  });
});
