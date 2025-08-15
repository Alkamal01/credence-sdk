/**
 * Community-First Verification Example
 * 
 * This example demonstrates the revolutionary community-based verification
 * system that verifies individuals through existing community trust networks
 * rather than relying on government IDs or formal documentation.
 */

import { CredenceSDK } from '../src/index';

// Example: Rural Farmer Verification Without Government ID
async function ruralFarmerVerificationExample() {
  console.log('🌾 Rural Farmer Verification - Community-First Approach');
  
  // Initialize SDK with community-first verification enabled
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
    // Step 1: Find or register the farmer's community
    console.log('🏘️ Step 1: Identifying farmer\'s community...');
    
    const farmLocation = { latitude: 11.0041, longitude: 7.7829 }; // Kano, Nigeria
    const nearbyCommunitiesAsync = await credence.findNearbyCommunitiesAsync(
      farmLocation.latitude, 
      farmLocation.longitude, 
      5 // 5km radius
    );

    let community;
    if (nearbyCommunitiesAsync.length === 0) {
      // Register new farming community
      community = await credence.registerCommunity({
        name: 'Kura Farming Community',
        type: 'village',
        location: {
          state: 'Kano',
          lga: 'Kura',
          coordinates: farmLocation
        },
        trustAnchors: []
      });
      console.log('✅ New community registered:', community.name);
    } else {
      community = nearbyCommunitiesAsync[0];
      console.log('✅ Found existing community:', community.name);
    }

    // Step 2: Verify community trust anchor (village head/chief)
    console.log('👑 Step 2: Verifying community trust anchor...');
    
    const trustAnchor = await credence.verifyTrustAnchor({
      userId: 'chief-kura-001',
      role: 'traditional_ruler',
      title: 'Village Head',
      communityId: community.id,
      verificationMethod: 'government_id' // Trust anchors can use traditional verification
    });
    console.log('✅ Trust anchor verified:', trustAnchor.title);

    // Step 3: Submit community verification request for farmer
    console.log('📝 Step 3: Submitting farmer verification request...');
    
    const verificationRequest = await credence.submitCommunityVerificationRequest({
      userId: 'farmer-amina-001',
      communityId: community.id,
      requestType: 'new_member',
      requestedLevel: 'bronze',
      supportingData: {
        personalInfo: {
          fullName: 'Amina Ibrahim',
          phoneNumber: '+2348123456789',
          gender: 'female'
        },
        residenceInfo: {
          address: 'Near the big baobab tree, Kura village',
          duration: 60, // 5 years
          landmarks: ['Baobab tree', 'Village well', 'Primary school']
        },
        livelihoodInfo: {
          type: 'farming',
          description: 'Rice and millet farming',
          location: {
            coordinates: farmLocation,
            landmarks: ['River bend', 'Old mosque', 'Market road']
          },
          duration: 36, // 3 years farming
          seasonalPatterns: {
            busyMonths: [5, 6, 7, 10, 11], // Planting and harvest seasons
            slowMonths: [12, 1, 2, 3],
            peakActivity: 'Rice harvest in November'
          },
          economicConnections: {
            suppliers: ['Kano Seeds Cooperative'],
            customers: ['Local rice mill', 'Kura market traders'],
            colleagues: ['Women farmers group'],
            competitors: []
          },
          verificationEvidence: {
            satelliteImagery: true,
            marketPresence: true,
            skillDemonstration: true,
            economicActivity: true
          }
        },
        familyConnections: ['husband-ibrahim-001', 'son-usman-001'],
        socialConnections: ['neighbor-fatima-001', 'friend-aisha-001']
      },
      requestedAttestations: [
        {
          attesterId: 'chief-kura-001',
          relationship: 'community_member',
          requestMessage: 'Village head, please confirm you know Amina Ibrahim'
        },
        {
          attesterId: 'neighbor-fatima-001',
          relationship: 'neighbor',
          requestMessage: 'Fatima, please confirm I am your neighbor'
        },
        {
          attesterId: 'husband-ibrahim-001',
          relationship: 'family',
          requestMessage: 'Ibrahim, please confirm our family relationship'
        }
      ]
    });

    console.log('✅ Verification request submitted:', verificationRequest.status);

    // Step 4: Simulate attestations from community members
    console.log('🤝 Step 4: Collecting community attestations...');

    // Village head attestation
    const chiefAttestation = await credence.submitCommunityAttestation({
      attesterId: 'chief-kura-001',
      subjectId: 'farmer-amina-001',
      communityId: community.id,
      attestationType: 'identity',
      relationship: 'community_member',
      relationshipDuration: 60,
      confidence: 'high',
      details: {
        howTheyKnow: 'She has lived in our village for 5 years, I know her family',
        howLongKnown: 60,
        frequencyOfInteraction: 'monthly',
        specificKnowledge: [
          'Lives near the baobab tree',
          'Married to Ibrahim the carpenter',
          'Has two children in our school',
          'Active in women farmers group'
        ]
      },
      verificationQuestions: [
        {
          question: 'What is the name of her husband?',
          answer: 'Ibrahim',
          verified: true
        },
        {
          question: 'Where does she farm?',
          answer: 'Near the river bend',
          verified: true
        }
      ]
    });

    // Neighbor attestation
    const neighborAttestation = await credence.submitCommunityAttestation({
      attesterId: 'neighbor-fatima-001',
      subjectId: 'farmer-amina-001',
      communityId: community.id,
      attestationType: 'residence',
      relationship: 'neighbor',
      relationshipDuration: 48,
      confidence: 'high',
      details: {
        howTheyKnow: 'She is my next-door neighbor, we share the well',
        howLongKnown: 48,
        frequencyOfInteraction: 'daily',
        specificKnowledge: [
          'Fetches water from our shared well every morning',
          'Her children play with my children',
          'We cook together during Ramadan',
          'She helps me when I am sick'
        ]
      }
    });

    // Family attestation
    const familyAttestation = await credence.submitCommunityAttestation({
      attesterId: 'husband-ibrahim-001',
      subjectId: 'farmer-amina-001',
      communityId: community.id,
      attestationType: 'family',
      relationship: 'family',
      relationshipDuration: 72,
      confidence: 'high',
      details: {
        howTheyKnow: 'She is my wife, we have been married for 6 years',
        howLongKnown: 72,
        frequencyOfInteraction: 'daily',
        specificKnowledge: [
          'Mother of our two children',
          'Manages our household finances',
          'Leads the women farmers cooperative',
          'Knows all our family traditions'
        ]
      }
    });

    console.log('✅ Community attestations collected');

    // Step 5: Verify livelihood through satellite imagery
    console.log('🛰️ Step 5: Satellite verification of farming activity...');
    
    const livelihoodVerification = await credence.verifyLivelihood(
      'farmer-amina-001',
      verificationRequest.supportingData.livelihoodInfo!
    );

    console.log('Livelihood Verification Results:');
    console.log(`- Verified: ${livelihoodVerification.verified}`);
    console.log(`- Confidence: ${(livelihoodVerification.confidence * 100).toFixed(1)}%`);
    console.log('- Evidence:');
    Object.entries(livelihoodVerification.evidence).forEach(([key, value]) => {
      console.log(`  • ${key}: ${value ? '✅' : '❌'}`);
    });

    // Step 6: Verify farming activity through satellite analysis
    console.log('🌾 Step 6: Detailed farming activity verification...');
    
    const farmingVerification = await credence.verifyFarmingActivity(
      'farmer-amina-001',
      farmLocation,
      'rice',
      36
    );

    console.log('Farming Activity Verification:');
    console.log(`- Verified: ${farmingVerification.verified}`);
    console.log(`- Confidence: ${(farmingVerification.confidence * 100).toFixed(1)}%`);
    console.log('- Evidence:');
    Object.entries(farmingVerification.evidence).forEach(([key, value]) => {
      console.log(`  • ${key}: ${value ? '✅' : '❌'}`);
    });

    // Step 7: Check user's trust level
    console.log('🎯 Step 7: Checking trust level and progress...');
    
    const trustLevel = await credence.getUserTrustLevel('farmer-amina-001');
    
    console.log('Trust Level Results:');
    console.log(`- Current Level: ${trustLevel.currentLevel.toUpperCase()}`);
    console.log('- Progress:');
    console.log(`  • Attestations: ${trustLevel.progress.attestationsReceived}/${trustLevel.progress.attestationsRequired}`);
    console.log(`  • Community Duration: ${trustLevel.progress.communityDuration} months`);
    console.log(`  • Livelihood Verified: ${trustLevel.progress.livelihoodVerified ? '✅' : '❌'}`);
    console.log(`- Estimated time to next level: ${trustLevel.estimatedTimeToNextLevel}`);

    // Step 8: Generate location-based verification challenges
    console.log('📍 Step 8: Testing local knowledge...');
    
    const locationChallenges = await credence.generateLocationChallenges(
      farmLocation,
      'landmarks'
    );

    console.log('Location Knowledge Challenges:');
    locationChallenges.challenges.slice(0, 3).forEach((challenge, index) => {
      console.log(`${index + 1}. ${challenge.question}`);
      challenge.options.forEach((option, i) => {
        console.log(`   ${String.fromCharCode(97 + i)}) ${option}`);
      });
      console.log(`   Correct: ${challenge.correctAnswer}`);
      console.log(`   Difficulty: ${challenge.difficulty}`);
      console.log('');
    });

    // Step 9: Final verification decision
    console.log('🎉 Step 9: Final verification decision...');
    
    const finalDecision = makeCommunityVerificationDecision(
      livelihoodVerification,
      farmingVerification,
      trustLevel,
      [chiefAttestation, neighborAttestation, familyAttestation]
    );

    console.log(`\n🎯 VERIFICATION DECISION: ${finalDecision.decision.toUpperCase()}`);
    console.log(`Trust Score: ${finalDecision.trustScore}/100`);
    console.log(`Services Unlocked: ${finalDecision.servicesUnlocked.join(', ')}`);
    console.log(`Reason: ${finalDecision.reason}`);
    console.log(`Next Steps: ${finalDecision.nextSteps.join(', ')}`);

  } catch (error) {
    console.error('❌ Community verification failed:', error);
  }
}

// Decision logic for community-first verification
function makeCommunityVerificationDecision(
  livelihoodVerification: any,
  farmingVerification: any,
  trustLevel: any,
  attestations: any[]
) {
  let trustScore = 50; // Base score
  const servicesUnlocked = [];
  let decision = 'review';
  let reason = '';
  const nextSteps = [];

  // Evaluate attestations
  const highConfidenceAttestations = attestations.filter(a => a.confidence === 'high').length;
  const familyAttestations = attestations.filter(a => a.relationship === 'family').length;
  const communityAttestations = attestations.filter(a => a.relationship === 'community_member').length;

  if (highConfidenceAttestations >= 3) {
    trustScore += 25;
  }
  if (familyAttestations >= 1) {
    trustScore += 15;
  }
  if (communityAttestations >= 1) {
    trustScore += 20;
  }

  // Evaluate livelihood verification
  if (livelihoodVerification.verified && livelihoodVerification.confidence > 0.8) {
    trustScore += 20;
  }

  // Evaluate farming verification
  if (farmingVerification.verified && farmingVerification.confidence > 0.7) {
    trustScore += 15;
  }

  // Make decision
  if (trustScore >= 85) {
    decision = 'approve';
    reason = 'Strong community attestations and verified livelihood activity';
    servicesUnlocked.push('Basic savings account', 'Mobile money', 'Microinsurance', 'Agricultural loans');
    nextSteps.push('Complete Bronze level requirements', 'Build more community connections');
  } else if (trustScore >= 70) {
    decision = 'approve_limited';
    reason = 'Good community support with some verification gaps';
    servicesUnlocked.push('Basic savings account', 'Mobile money');
    nextSteps.push('Get additional attestations', 'Verify more livelihood details');
  } else if (trustScore >= 50) {
    decision = 'review';
    reason = 'Moderate trust level - requires additional verification';
    nextSteps.push('Get more community attestations', 'Provide additional livelihood evidence');
  } else {
    decision = 'reject';
    reason = 'Insufficient community verification';
    nextSteps.push('Establish stronger community connections', 'Provide more evidence of residence and livelihood');
  }

  return {
    decision,
    trustScore: Math.min(trustScore, 100),
    servicesUnlocked,
    reason,
    nextSteps
  };
}

// Export for use in other files
export { ruralFarmerVerificationExample };

// Run if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  ruralFarmerVerificationExample().catch(console.error);
}
