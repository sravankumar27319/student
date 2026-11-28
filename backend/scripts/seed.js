import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Job } from '../models/Job.js';
import { Application } from '../models/Application.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const seedDatabase = async () => {
  try {
    await connectDB();
    console.log('[Seed] Connected to PostgreSQL (Neon)');

    // Clear old data (Order matters due to foreign keys)
    await Application.deleteMany({});
    await Job.deleteMany({});
    await User.deleteMany({});
    console.log('[Seed] Cleared existing data');

    // Create dummy sample resume file for seeds
    const uploadsDir = path.join(__dirname, '..', 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const sampleResumeName = 'sample-resume.pdf';
    const sampleResumePath = path.join(uploadsDir, sampleResumeName);
    if (!fs.existsSync(sampleResumePath)) {
      fs.writeFileSync(sampleResumePath, '%PDF-1.4 Mock Student Resume Document Content for Placement Tracker');
    }

    // 1. Create Main Admin & Department Admin
    const admin = await User.create({
      name: 'Dr. Arthur Vance (Placement Officer)',
      email: 'admin@university.edu',
      password: 'Admin@123',
      role: 'MAIN_ADMIN',
      phone: '+1 (555) 234-5678',
      college: 'Apex Institute of Technology',
      department: 'Placement & Career Development Cell',
      rollNumber: 'ADM-001',
    });

    await User.create({
      name: 'Prof. Elena Rostova (CSE Coordinator)',
      email: 'cse.admin@university.edu',
      password: 'DeptAdmin@123',
      role: 'DEPARTMENT_ADMIN',
      phone: '+1 (555) 234-5699',
      college: 'Apex Institute of Technology',
      department: 'Computer Science',
      rollNumber: 'DADM-CSE-01',
    });

    // 2. Create Students
    const student1 = await User.create({
      name: 'Alex Johnson',
      email: 'alex@university.edu',
      password: 'Student@123',
      role: 'STUDENT',
      phone: '+1 (555) 123-4567',
      college: 'Apex Institute of Technology',
      department: 'Computer Science',
      rollNumber: 'CS-2022-042',
      graduationYear: 2026,
      cgpa: 8.8,
      skills: ['React.js', 'Node.js', 'TypeScript', 'MongoDB', 'AWS', 'Tailwind CSS'],
      resume: {
        filename: sampleResumeName,
        originalName: 'Alex_Johnson_Resume.pdf',
        url: `/api/students/resume/${sampleResumeName}`,
        size: 1024 * 180,
        mimeType: 'application/pdf',
        uploadedAt: new Date(Date.now() - 15 * 86400000),
      },
    });

    const student2 = await User.create({
      name: 'Priya Sharma',
      email: 'priya@university.edu',
      password: 'Student@123',
      role: 'STUDENT',
      phone: '+1 (555) 987-6543',
      college: 'Apex Institute of Technology',
      department: 'Information Technology',
      rollNumber: 'IT-2022-019',
      graduationYear: 2026,
      cgpa: 9.2,
      skills: ['Java', 'Spring Boot', 'PostgreSQL', 'Docker', 'Kubernetes', 'Microservices'],
      resume: {
        filename: sampleResumeName,
        originalName: 'Priya_Sharma_Resume.pdf',
        url: `/api/students/resume/${sampleResumeName}`,
        size: 1024 * 220,
        mimeType: 'application/pdf',
        uploadedAt: new Date(Date.now() - 20 * 86400000),
      },
    });

    const student3 = await User.create({
      name: 'Rahul Verma',
      email: 'rahul@university.edu',
      password: 'Student@123',
      role: 'STUDENT',
      phone: '+1 (555) 456-7890',
      college: 'Apex Institute of Technology',
      department: 'Electronics & Communication',
      rollNumber: 'EC-2022-088',
      graduationYear: 2026,
      cgpa: 7.4,
      skills: ['C++', 'Embedded Systems', 'IoT', 'Python', 'MATLAB', 'ARM Cortex'],
      resume: {
        filename: sampleResumeName,
        originalName: 'Rahul_Verma_Resume.pdf',
        url: `/api/students/resume/${sampleResumeName}`,
        size: 1024 * 150,
        mimeType: 'application/pdf',
        uploadedAt: new Date(Date.now() - 10 * 86400000),
      },
    });

    const student4 = await User.create({
      name: 'Sneha Patel',
      email: 'sneha@university.edu',
      password: 'Student@123',
      role: 'STUDENT',
      phone: '+1 (555) 321-7654',
      college: 'Apex Institute of Technology',
      department: 'Data Science',
      rollNumber: 'DS-2022-015',
      graduationYear: 2026,
      cgpa: 8.1,
      skills: ['Python', 'Machine Learning', 'TensorFlow', 'PyTorch', 'SQL', 'Tableau'],
      resume: {
        filename: sampleResumeName,
        originalName: 'Sneha_Patel_Resume.pdf',
        url: `/api/students/resume/${sampleResumeName}`,
        size: 1024 * 210,
        mimeType: 'application/pdf',
        uploadedAt: new Date(Date.now() - 5 * 86400000),
      },
    });

    console.log('[Seed] Users created');

    // 3. Create Jobs
    const jobs = await Job.create([
      {
        title: 'Software Development Engineer (SDE-1)',
        company: 'Google',
        description:
          'Join Google Core Engineering team to build massive-scale distributed infrastructure, performant web applications, and resilient cloud services.',
        location: 'Mountain View, CA / Remote',
        employmentType: 'Full-time',
        skills: ['Data Structures & Algorithms', 'C++', 'Java', 'Python', 'Distributed Systems'],
        eligibility: {
          minCgpa: 8.0,
          departments: ['Computer Science', 'Information Technology', 'Data Science'],
        },
        salary: '$145,000 - $175,000 / year',
        deadline: new Date(Date.now() + 30 * 86400000),
        status: 'OPEN',
        createdBy: admin._id,
      },
      {
        title: 'Cloud Solutions Associate',
        company: 'Microsoft',
        description:
          'Work with Azure Cloud Architecture and enterprise customers to modernize workloads, design resilient hybrid cloud backends, and optimize pipelines.',
        location: 'Redmond, WA / Hybrid',
        employmentType: 'Full-time',
        skills: ['Azure', 'C#', '.NET Core', 'Docker', 'CI/CD', 'Cloud Architecture'],
        eligibility: {
          minCgpa: 7.0,
          departments: ['All'],
        },
        salary: '$130,000 - $155,000 / year',
        deadline: new Date(Date.now() + 20 * 86400000),
        status: 'OPEN',
        createdBy: admin._id,
      },
      {
        title: 'Frontend Engineer Intern',
        company: 'Amazon',
        description:
          'Build lightning-fast, accessible customer-facing web interfaces using React, Next.js, and Amazon Web Services.',
        location: 'Seattle, WA',
        employmentType: 'Internship',
        skills: ['JavaScript', 'React.js', 'CSS3', 'REST APIs', 'UI/UX Design'],
        eligibility: {
          minCgpa: 6.5,
          departments: ['All'],
        },
        salary: '$8,500 / month',
        deadline: new Date(Date.now() + 14 * 86400000),
        status: 'OPEN',
        createdBy: admin._id,
      },
      {
        title: 'Network Systems & Embedded Engineer',
        company: 'Cisco Systems',
        description:
          'Design next-generation networking protocols, router microcode, and telemetry monitoring tools for high-throughput enterprise edge hardware.',
        location: 'San Jose, CA',
        employmentType: 'Full-time',
        skills: ['C', 'C++', 'Networking Protocols', 'Linux Kernel', 'Embedded Systems'],
        eligibility: {
          minCgpa: 7.0,
          departments: ['Electronics & Communication', 'Computer Science'],
        },
        salary: '$120,000 - $140,000 / year',
        deadline: new Date(Date.now() + 25 * 86400000),
        status: 'OPEN',
        createdBy: admin._id,
      },
      {
        title: 'Technology Analyst - FinTech',
        company: 'JP Morgan Chase',
        description:
          'Develop algorithmic trading infrastructure, real-time risk analytics, and secure ledger integration for global banking transactions.',
        location: 'New York, NY',
        employmentType: 'Full-time',
        skills: ['Java', 'Spring Boot', 'SQL', 'Kafka', 'Financial Modeling'],
        eligibility: {
          minCgpa: 7.5,
          departments: ['Computer Science', 'Information Technology', 'Data Science'],
        },
        salary: '$140,000 - $160,000 / year',
        deadline: new Date(Date.now() + 18 * 86400000),
        status: 'OPEN',
        createdBy: admin._id,
      },
      {
        title: 'Machine Learning Research Engineer',
        company: 'Uber Technologies',
        description:
          'Build dynamic pricing optimization, geospatial prediction, and routing dispatch intelligence using deep learning and reinforcement learning.',
        location: 'San Francisco, CA',
        employmentType: 'Full-time',
        skills: ['Python', 'PyTorch', 'TensorFlow', 'Spark', 'MLOps', 'Distributed Compute'],
        eligibility: {
          minCgpa: 8.0,
          departments: ['Computer Science', 'Data Science'],
        },
        salary: '$150,000 - $185,000 / year',
        deadline: new Date(Date.now() + 40 * 86400000),
        status: 'OPEN',
        createdBy: admin._id,
      },
    ]);

    console.log(`[Seed] ${jobs.length} Jobs created`);

    // 4. Create Applications with sample timelines
    await Application.create([
      {
        studentId: student1._id,
        jobId: jobs[0]._id, // Google
        resume: student1.resume,
        status: 'Interview',
        statusHistory: [
          { status: 'Applied', date: new Date(Date.now() - 12 * 86400000), remarks: 'Applied via student portal' },
          { status: 'Under Review', date: new Date(Date.now() - 9 * 86400000), remarks: 'Resume verified and forwarded to recruiting panel' },
          { status: 'Shortlisted', date: new Date(Date.now() - 6 * 86400000), remarks: 'Cleared initial technical screening assessment' },
          { status: 'Interview', date: new Date(Date.now() - 2 * 86400000), remarks: 'Technical round 1 scheduled for Friday 10:00 AM PST' },
        ],
        appliedAt: new Date(Date.now() - 12 * 86400000),
      },
      {
        studentId: student1._id,
        jobId: jobs[2]._id, // Amazon
        resume: student1.resume,
        status: 'Shortlisted',
        statusHistory: [
          { status: 'Applied', date: new Date(Date.now() - 8 * 86400000), remarks: 'Applied via student portal' },
          { status: 'Under Review', date: new Date(Date.now() - 5 * 86400000), remarks: 'Portfolio and GitHub projects under review' },
          { status: 'Shortlisted', date: new Date(Date.now() - 1 * 86400000), remarks: 'Shortlisted for online coding challenge' },
        ],
        appliedAt: new Date(Date.now() - 8 * 86400000),
      },
      {
        studentId: student2._id,
        jobId: jobs[1]._id, // Microsoft
        resume: student2.resume,
        status: 'Selected',
        statusHistory: [
          { status: 'Applied', date: new Date(Date.now() - 18 * 86400000), remarks: 'Application submitted' },
          { status: 'Under Review', date: new Date(Date.now() - 14 * 86400000), remarks: 'Credentials validated' },
          { status: 'Shortlisted', date: new Date(Date.now() - 10 * 86400000), remarks: 'Selected for direct interviews' },
          { status: 'Interview', date: new Date(Date.now() - 6 * 86400000), remarks: 'Final Partner round completed' },
          { status: 'Selected', date: new Date(Date.now() - 1 * 86400000), remarks: 'Formal offer letter released with package $145,000' },
        ],
        appliedAt: new Date(Date.now() - 18 * 86400000),
      },
      {
        studentId: student3._id,
        jobId: jobs[3]._id, // Cisco
        resume: student3.resume,
        status: 'Under Review',
        statusHistory: [
          { status: 'Applied', date: new Date(Date.now() - 4 * 86400000), remarks: 'Application submitted' },
          { status: 'Under Review', date: new Date(Date.now() - 2 * 86400000), remarks: 'Electronics Department candidate profile under review' },
        ],
        appliedAt: new Date(Date.now() - 4 * 86400000),
      },
      {
        studentId: student4._id,
        jobId: jobs[5]._id, // Uber ML
        resume: student4.resume,
        status: 'Shortlisted',
        statusHistory: [
          { status: 'Applied', date: new Date(Date.now() - 5 * 86400000), remarks: 'Application submitted' },
          { status: 'Under Review', date: new Date(Date.now() - 3 * 86400000), remarks: 'Machine Learning portfolio reviewed' },
          { status: 'Shortlisted', date: new Date(Date.now() - 1 * 86400000), remarks: 'Shortlisted for Take-Home ML Model evaluation' },
        ],
        appliedAt: new Date(Date.now() - 5 * 86400000),
      },
    ]);

    console.log('[Seed] Sample applications created');
    console.log('\n=============================================');
    console.log(' SEED COMPLETED SUCCESSFULLY!');
    console.log(' Admin Login:   admin@university.edu / Admin@123');
    console.log(' Student Login: alex@university.edu / Student@123');
    console.log(' Student Login: priya@university.edu / Student@123');
    console.log('=============================================\n');

    process.exit(0);
  } catch (error) {
    console.error('[Seed Error]:', error);
    process.exit(1);
  }
};

seedDatabase();
