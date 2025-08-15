/**
 * Example: AI-Enhanced Verification with Groq Integration
 * 
 * This example demonstrates how to use Credence SDK with AI-powered
 * fraud detection and trust scoring using Groq API.
 */

import { CredenceSDK } from '../src/index';

// Example: Banking Application with AI-Enhanced Verification
async function bankingVerificationExample() {
  console.log('🏦 Banking Verification with AI Enhancement');
  
  // Initialize SDK with AI enabled
  const credence = new CredenceSDK({
    apiKey: 'your-credence-api-key',
    sandbox: true,
    ai: {
      enabled: true,
      groqApiKey: 'your-groq-api-key', // Get from https://console.groq.com
      model: 'llama3-8b-8192' // Fast and accurate model
    }
  });

  try {
    // Step 1: Business initiates verification
    const verification = await credence.initVerification({
      userId: 'customer-12345',
      rulesProfile: 'banking',
      callbackUrl: 'https://yourbank.com/webhook',
      metadata: {
        accountType: 'premium',
        requestedLimit: 50000
      }
    });

    console.log('✅ Verification initiated:', verification.id);

    // Step 2: Customer performs verification steps
    // (In real app, customer would do this in their mobile app/browser)
    
    // Simulate biometric upload
    console.log('📸 Processing biometric data...');
    // await credence.uploadBiometric(verification.id, selfieFile, 'selfie');

    // Simulate device fingerprinting
    console.log('🖥️ Collecting device fingerprint...');
    // await credence.uploadDeviceFingerprint(verification.id, deviceData);

    // Step 3: Get AI-powered insights
    console.log('🤖 Running AI fraud analysis...');
    const aiInsights = await credence.getAIInsights(verification.id);
    
    console.log('AI Fraud Analysis Results:');
    console.log(`- Risk Score: ${aiInsights.riskScore}/100`);
    console.log(`- Confidence: ${(aiInsights.confidence * 100).toFixed(1)}%`);
    console.log('- Fraud Signals:');
    aiInsights.fraudSignals.forEach(signal => {
      console.log(`  • ${signal.type} (${signal.severity}): ${signal.description}`);
    });
    console.log('- Recommendations:', aiInsights.recommendations);

    // Step 4: Get AI-enhanced trust score
    console.log('🎯 Calculating AI trust score...');
    const trustScore = await credence.getTrustScore(verification.id);
    
    console.log('Trust Score Results:');
    console.log(`- Overall Score: ${trustScore.score}/100`);
    console.log('- Contributing Factors:');
    trustScore.factors.forEach(factor => {
      console.log(`  • ${factor.type}: ${factor.score}/100 (weight: ${(factor.weight * 100).toFixed(0)}%)`);
      console.log(`    ${factor.description}`);
    });

    // Step 5: Behavioral pattern analysis
    console.log('🧠 Analyzing behavioral patterns...');
    const behavioralAnalysis = await credence.analyzeBehavioralPatterns(verification.id);
    
    console.log('Behavioral Analysis:');
    console.log(`- Anomaly Score: ${behavioralAnalysis.anomalyScore}/100`);
    console.log(`- Confidence: ${(behavioralAnalysis.confidence * 100).toFixed(1)}%`);
    console.log('- Detected Patterns:', behavioralAnalysis.patterns);

    // Step 6: Make business decision
    const decision = makeBusinessDecision(aiInsights, trustScore, behavioralAnalysis);
    console.log(`\n🎯 Business Decision: ${decision.action.toUpperCase()}`);
    console.log(`Reason: ${decision.reason}`);

  } catch (error) {
    console.error('❌ Verification failed:', error);
  }
}

// Example: Marketplace Seller Verification
async function marketplaceVerificationExample() {
  console.log('\n🛒 Marketplace Seller Verification with AI');
  
  const credence = new CredenceSDK({
    apiKey: 'your-credence-api-key',
    sandbox: true,
    ai: {
      enabled: true,
      groqApiKey: 'your-groq-api-key',
      model: 'llama3-8b-8192'
    }
  });

  try {
    const verification = await credence.initVerification({
      userId: 'seller-67890',
      rulesProfile: 'marketplace',
      metadata: {
        sellerType: 'business',
        expectedVolume: 'high'
      }
    });

    // Real-time event listening for AI updates
    credence.subscribe('trustscore.updated', (event) => {
      console.log('🔄 Trust score updated in real-time:', event.data);
    });

    credence.subscribe('ai.fraud_detected', (event) => {
      console.log('⚠️ AI detected potential fraud:', event.data);
    });

    // Get comprehensive AI analysis
    const [insights, trustScore, behavioral] = await Promise.all([
      credence.getAIInsights(verification.id),
      credence.getTrustScore(verification.id),
      credence.analyzeBehavioralPatterns(verification.id)
    ]);

    // Marketplace-specific decision logic
    const decision = makeMarketplaceDecision(insights, trustScore, behavioral);
    console.log(`Marketplace Decision: ${decision.action}`);
    console.log(`Seller Tier: ${decision.tier}`);
    console.log(`Monitoring Level: ${decision.monitoring}`);

  } catch (error) {
    console.error('❌ Marketplace verification failed:', error);
  }
}

// Example: Micro-lending Risk Assessment
async function microLendingExample() {
  console.log('\n💰 Micro-lending Risk Assessment with AI');
  
  const credence = new CredenceSDK({
    apiKey: 'your-credence-api-key',
    sandbox: true,
    ai: {
      enabled: true,
      groqApiKey: 'your-groq-api-key',
      model: 'llama3-70b-8192' // More powerful model for complex risk analysis
    }
  });

  try {
    const verification = await credence.initVerification({
      userId: 'borrower-11111',
      rulesProfile: 'micro-lending',
      metadata: {
        loanAmount: 5000,
        purpose: 'business_expansion'
      }
    });

    // AI-powered risk assessment
    const riskAssessment = await credence.getAIInsights(verification.id);
    const trustScore = await credence.getTrustScore(verification.id);

    // Calculate loan terms based on AI analysis
    const loanTerms = calculateLoanTerms(riskAssessment, trustScore);
    console.log('AI-Calculated Loan Terms:');
    console.log(`- Approved Amount: $${loanTerms.amount}`);
    console.log(`- Interest Rate: ${loanTerms.interestRate}%`);
    console.log(`- Term: ${loanTerms.termMonths} months`);
    console.log(`- Risk Category: ${loanTerms.riskCategory}`);

  } catch (error) {
    console.error('❌ Micro-lending assessment failed:', error);
  }
}

// Business decision logic
function makeBusinessDecision(insights: any, trustScore: any, behavioral: any) {
  const riskScore = insights.riskScore;
  const trust = trustScore.score;
  const anomaly = behavioral.anomalyScore;

  if (riskScore > 70 || anomaly > 80) {
    return {
      action: 'reject',
      reason: 'High fraud risk detected by AI analysis'
    };
  } else if (riskScore > 40 || trust < 60 || anomaly > 50) {
    return {
      action: 'manual_review',
      reason: 'Moderate risk - requires human review'
    };
  } else {
    return {
      action: 'approve',
      reason: 'Low risk - AI confidence high'
    };
  }
}

function makeMarketplaceDecision(insights: any, trustScore: any, behavioral: any) {
  const trust = trustScore.score;
  const risk = insights.riskScore;

  let tier = 'bronze';
  let monitoring = 'standard';

  if (trust > 85 && risk < 20) {
    tier = 'gold';
    monitoring = 'light';
  } else if (trust > 70 && risk < 40) {
    tier = 'silver';
    monitoring = 'standard';
  } else if (risk > 60) {
    monitoring = 'enhanced';
  }

  return {
    action: risk > 80 ? 'reject' : 'approve',
    tier,
    monitoring
  };
}

function calculateLoanTerms(riskAssessment: any, trustScore: any) {
  const baseRate = 12; // 12% base interest rate
  const riskMultiplier = riskAssessment.riskScore / 100;
  const trustMultiplier = (100 - trustScore.score) / 100;
  
  const interestRate = baseRate + (riskMultiplier * 8) + (trustMultiplier * 5);
  const maxAmount = trustScore.score > 80 ? 5000 : trustScore.score > 60 ? 3000 : 1000;
  
  return {
    amount: maxAmount,
    interestRate: Math.round(interestRate * 100) / 100,
    termMonths: trustScore.score > 70 ? 12 : 6,
    riskCategory: riskAssessment.riskScore < 30 ? 'low' : riskAssessment.riskScore < 60 ? 'medium' : 'high'
  };
}

// Run examples
async function runExamples() {
  console.log('🚀 Credence AI-Enhanced SDK Examples\n');
  
  await bankingVerificationExample();
  await marketplaceVerificationExample();
  await microLendingExample();
  
  console.log('\n✨ All examples completed!');
}

// Export for use in other files
export {
  bankingVerificationExample,
  marketplaceVerificationExample,
  microLendingExample,
  runExamples
};

// Run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  runExamples().catch(console.error);
}
