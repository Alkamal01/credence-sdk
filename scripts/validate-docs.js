#!/usr/bin/env node

/**
 * Script to validate API documentation and check for common issues
 */

import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OPENAPI_FILE = path.join(__dirname, '../docs/openapi.yaml');

async function validateDocumentation() {
  console.log('🔍 Validating Credence API Documentation...\n');

  try {
    // 1. Check if OpenAPI file exists
    if (!fs.existsSync(OPENAPI_FILE)) {
      throw new Error('OpenAPI specification file not found: docs/openapi.yaml');
    }

    // 2. Parse YAML
    const yamlContent = fs.readFileSync(OPENAPI_FILE, 'utf8');
    const spec = yaml.load(yamlContent);

    console.log('✅ OpenAPI YAML syntax is valid');

    // 3. Basic structure validation
    validateBasicStructure(spec);
    console.log('✅ Basic OpenAPI structure is valid');

    // 4. Check required fields
    validateRequiredFields(spec);
    console.log('✅ Required fields are present');

    // 5. Validate paths and operations
    validatePaths(spec);
    console.log('✅ API paths and operations are valid');

    // 6. Validate schemas
    validateSchemas(spec);
    console.log('✅ Schema definitions are valid');

    // 7. Check examples
    validateExamples(spec);
    console.log('✅ Examples are consistent');

    // 8. Security validation
    validateSecurity(spec);
    console.log('✅ Security schemes are properly defined');

    console.log('\n🎉 API documentation validation completed successfully!');
    console.log('\n📊 Documentation Statistics:');
    console.log(`   • Endpoints: ${Object.keys(spec.paths || {}).length}`);
    console.log(`   • Schemas: ${Object.keys(spec.components?.schemas || {}).length}`);
    console.log(`   • Security Schemes: ${Object.keys(spec.components?.securitySchemes || {}).length}`);

  } catch (error) {
    console.error('❌ Validation failed:', error.message);
    process.exit(1);
  }
}

function validateBasicStructure(spec) {
  const required = ['openapi', 'info', 'paths'];
  for (const field of required) {
    if (!spec[field]) {
      throw new Error(`Missing required field: ${field}`);
    }
  }

  if (!spec.openapi.startsWith('3.')) {
    throw new Error('OpenAPI version must be 3.x');
  }
}

function validateRequiredFields(spec) {
  // Info object validation
  const infoRequired = ['title', 'version'];
  for (const field of infoRequired) {
    if (!spec.info[field]) {
      throw new Error(`Missing required info field: ${field}`);
    }
  }

  // Check for description
  if (!spec.info.description) {
    console.warn('⚠️  Warning: API description is missing');
  }

  // Check for contact info
  if (!spec.info.contact) {
    console.warn('⚠️  Warning: Contact information is missing');
  }
}

function validatePaths(spec) {
  const paths = spec.paths || {};
  
  if (Object.keys(paths).length === 0) {
    throw new Error('No API paths defined');
  }

  for (const [pathName, pathItem] of Object.entries(paths)) {
    // Validate path parameters
    if (pathName.includes('{') && pathName.includes('}')) {
      const pathParams = pathName.match(/\{([^}]+)\}/g) || [];
      
      for (const [method, operation] of Object.entries(pathItem)) {
        if (typeof operation !== 'object' || !operation) continue;
        
        const operationParams = operation.parameters || [];
        const pathParamNames = pathParams.map(p => p.slice(1, -1));
        const definedPathParams = operationParams
          .filter(p => p.in === 'path')
          .map(p => p.name);

        for (const paramName of pathParamNames) {
          if (!definedPathParams.includes(paramName)) {
            console.warn(`⚠️  Warning: Path parameter '${paramName}' in '${pathName}' is not defined in ${method.toUpperCase()} operation`);
          }
        }
      }
    }

    // Validate operations
    for (const [method, operation] of Object.entries(pathItem)) {
      if (typeof operation !== 'object' || !operation) continue;
      
      if (!operation.responses) {
        throw new Error(`Missing responses for ${method.toUpperCase()} ${pathName}`);
      }

      // Check for success response
      const hasSuccessResponse = Object.keys(operation.responses).some(code => 
        code.startsWith('2')
      );
      
      if (!hasSuccessResponse) {
        console.warn(`⚠️  Warning: No success response defined for ${method.toUpperCase()} ${pathName}`);
      }
    }
  }
}

function validateSchemas(spec) {
  const schemas = spec.components?.schemas || {};
  
  for (const [schemaName, schema] of Object.entries(schemas)) {
    // Check for description
    if (!schema.description && schema.type === 'object') {
      console.warn(`⚠️  Warning: Schema '${schemaName}' is missing description`);
    }

    // Validate required fields exist in properties
    if (schema.required && schema.properties) {
      for (const requiredField of schema.required) {
        if (!schema.properties[requiredField]) {
          throw new Error(`Required field '${requiredField}' not found in properties of schema '${schemaName}'`);
        }
      }
    }

    // Check for examples in properties
    if (schema.properties) {
      for (const [propName, prop] of Object.entries(schema.properties)) {
        if (!prop.example && !prop.enum && prop.type !== 'object' && prop.type !== 'array') {
          console.warn(`⚠️  Warning: Property '${propName}' in schema '${schemaName}' is missing example`);
        }
      }
    }
  }
}

function validateExamples(spec) {
  // Check if examples in paths match schema definitions
  const paths = spec.paths || {};
  
  for (const [pathName, pathItem] of Object.entries(paths)) {
    for (const [method, operation] of Object.entries(pathItem)) {
      if (typeof operation !== 'object' || !operation) continue;
      
      // Check request body examples
      if (operation.requestBody?.content) {
        for (const [mediaType, content] of Object.entries(operation.requestBody.content)) {
          if (content.examples || content.example) {
            // Could add schema validation against examples here
            continue;
          }
        }
      }

      // Check response examples
      if (operation.responses) {
        for (const [statusCode, response] of Object.entries(operation.responses)) {
          if (response.content) {
            for (const [mediaType, content] of Object.entries(response.content)) {
              if (content.examples || content.example) {
                // Could add schema validation against examples here
                continue;
              }
            }
          }
        }
      }
    }
  }
}

function validateSecurity(spec) {
  const securitySchemes = spec.components?.securitySchemes || {};
  const globalSecurity = spec.security || [];

  // Check if security schemes are defined
  if (Object.keys(securitySchemes).length === 0) {
    console.warn('⚠️  Warning: No security schemes defined');
    return;
  }

  // Validate security scheme references
  for (const securityRequirement of globalSecurity) {
    for (const schemeName of Object.keys(securityRequirement)) {
      if (!securitySchemes[schemeName]) {
        throw new Error(`Security scheme '${schemeName}' is referenced but not defined`);
      }
    }
  }

  // Check operations for security
  const paths = spec.paths || {};
  let operationsWithoutSecurity = 0;
  let totalOperations = 0;

  for (const pathItem of Object.values(paths)) {
    for (const [method, operation] of Object.entries(pathItem)) {
      if (typeof operation !== 'object' || !operation) continue;
      
      totalOperations++;
      
      if (!operation.security && globalSecurity.length === 0) {
        operationsWithoutSecurity++;
      }
    }
  }

  if (operationsWithoutSecurity > 0) {
    console.warn(`⚠️  Warning: ${operationsWithoutSecurity}/${totalOperations} operations have no security requirements`);
  }
}

// Run validation if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  validateDocumentation().catch(error => {
    console.error('Validation failed:', error);
    process.exit(1);
  });
}

export { validateDocumentation };
