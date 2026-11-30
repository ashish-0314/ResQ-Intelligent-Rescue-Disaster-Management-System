const path = require('path');
const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'ResQ – Intelligent Rescue & Disaster Management System API',
      version: '1.0.0',
      description:
        'REST API documentation for the ResQ emergency coordination platform. Supports 6 RBAC roles, geospatial dispatch, real-time tracking, resource inventory, hospital/shelter capacity, volunteer operations, and optional Gemini AI advisory analysis. Note: Academic prototype, not a certified emergency dispatch service.',
    },
    servers: [{ url: '/api', description: 'API Base Path' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [{ bearerAuth: [] }],
    tags: [
      { name: 'Auth', description: 'Authentication, registration, password & profile' },
      { name: 'Users', description: 'Admin user management and operational role approvals' },
      { name: 'Incidents', description: 'Emergency SOS reporting, verification, priority & AI analysis' },
      { name: 'RescueTeams', description: 'Rescue units, equipment, members, availability & location' },
      { name: 'Assignments', description: 'Intelligent team recommendation & mission lifecycle' },
      { name: 'Routing', description: 'OSRM route calculation with disaster safety disclaimers' },
      { name: 'Resources', description: 'Relief inventory, allocations, distributions & camp transfers' },
      { name: 'Hospitals', description: 'Medical facilities, bed capacity & ambulances' },
      { name: 'Shelters', description: 'Relief camps, occupancy & essential supplies' },
      { name: 'Volunteers', description: 'Volunteer verification, skills, availability & task assignment' },
      { name: 'Notifications', description: 'Role-scoped real-time & persistent notifications' },
      { name: 'HighRiskZones', description: 'Hazard area advisories & map overlays' },
      { name: 'Analytics', description: 'Command-center statistics, trends & audit logs' },
    ],
  },
  apis: [path.resolve(__dirname, '../routes/*.js')],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
