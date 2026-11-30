const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');
const env = require('./config/env');
const swaggerSpec = require('./config/swagger');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const incidentRoutes = require('./routes/incidentRoutes');
const rescueTeamRoutes = require('./routes/rescueTeamRoutes');
const assignmentRoutes = require('./routes/assignmentRoutes');
const routingRoutes = require('./routes/routingRoutes');
const resourceRoutes = require('./routes/resourceRoutes');
const hospitalRoutes = require('./routes/hospitalRoutes');
const shelterRoutes = require('./routes/shelterRoutes');
const volunteerRoutes = require('./routes/volunteerRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const highRiskZoneRoutes = require('./routes/highRiskZoneRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
    })
  );
  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Serve validated uploaded incident images
  app.use('/uploads', express.static(path.resolve(__dirname, 'uploads')));

  // Health & prototype status endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'ResQ – Intelligent Rescue & Disaster Management System API',
      status: 'operational',
      timestamp: new Date().toISOString(),
      aiProvider: env.geminiApiKey ? 'gemini-api' : 'rule-based-fallback',
      disclaimer:
        'Academic capstone prototype. Not a certified emergency dispatch service.',
    });
  });

  // Swagger / OpenAPI Documentation
  app.get('/api/docs.json', (_req, res) => res.json(swaggerSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  // Rate limit API endpoints
  app.use('/api', apiLimiter);

  // Mount REST routes
  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/incidents', incidentRoutes);
  app.use('/api/rescue-teams', rescueTeamRoutes);
  app.use('/api/assignments', assignmentRoutes);
  app.use('/api/routing', routingRoutes);
  app.use('/api/resources', resourceRoutes);
  app.use('/api/hospitals', hospitalRoutes);
  app.use('/api/shelters', shelterRoutes);
  app.use('/api/volunteers', volunteerRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/high-risk-zones', highRiskZoneRoutes);
  app.use('/api/analytics', analyticsRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
