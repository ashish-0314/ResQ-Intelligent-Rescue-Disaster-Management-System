const { Resource, ResourceAllocation, Shelter } = require('../models');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { generateCode } = require('../utils/idGenerator');
const { buildGeoPoint } = require('../utils/geoUtils');
const { runWithOptionalTransaction } = require('../services/transactionHelper');
const { logAudit } = require('../services/auditService');
const { notifyRoles } = require('../services/notificationService');

const listResources = asyncHandler(async (req, res) => {
  const { category, status, shelterId, search } = req.query;
  const filter = {};
  if (category) filter.category = category;
  if (status) filter.status = status;
  if (shelterId) filter.managedByShelterId = shelterId;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { resourceCode: { $regex: search, $options: 'i' } },
      { storageLocationName: { $regex: search, $options: 'i' } },
    ];
  }

  const resources = await Resource.find(filter)
    .populate('managedByShelterId', 'campCode name address')
    .sort({ status: -1, createdAt: -1 });

  res.json({ success: true, data: resources });
});

const createResource = asyncHandler(async (req, res, next) => {
  const {
    name,
    category,
    unit = 'units',
    totalQuantity,
    reorderThreshold = 15,
    managedByShelterId = null,
    storageLocationName = 'Central Relief Depot',
    lat,
    lng,
  } = req.body;

  if (!name || !category || totalQuantity === undefined) {
    return next(new AppError('Name, category, and totalQuantity are required.', 400));
  }

  const qty = Math.max(0, Number(totalQuantity));
  let shelterRef = managedByShelterId || null;
  let geoPt = lat !== undefined && lng !== undefined ? buildGeoPoint(lng, lat) : null;

  if (req.user.role === 'relief_camp_admin') {
    const myShelter = await Shelter.findOne({ userId: req.user._id });
    if (myShelter) {
      shelterRef = myShelter._id;
      geoPt = geoPt || myShelter.location;
    }
  }

  const resource = await Resource.create({
    resourceCode: generateCode('RES'),
    name: name.trim(),
    category,
    unit: unit.trim(),
    totalQuantity: qty,
    availableQuantity: qty,
    allocatedQuantity: 0,
    reorderThreshold: Math.max(0, Number(reorderThreshold) || 15),
    managedByShelterId: shelterRef,
    storageLocationName,
    location: geoPt || buildGeoPoint(76.2673, 9.9312),
    lastRestockedAt: new Date(),
  });

  await logAudit({
    req,
    action: 'RESOURCE_CREATED',
    entityType: 'Resource',
    entityId: resource._id,
    description: `Added resource ${resource.name} (${qty} ${resource.unit})`,
  });

  res.status(201).json({ success: true, message: 'Resource added to inventory.', data: resource });
});

const updateResource = asyncHandler(async (req, res, next) => {
  const resource = await Resource.findById(req.params.id);
  if (!resource) return next(new AppError('Resource not found.', 404));

  const { name, unit, reorderThreshold, restockQuantity, storageLocationName } = req.body;
  if (name !== undefined) resource.name = name.trim();
  if (unit !== undefined) resource.unit = unit.trim();
  if (reorderThreshold !== undefined) resource.reorderThreshold = Math.max(0, Number(reorderThreshold));
  if (storageLocationName !== undefined) resource.storageLocationName = storageLocationName.trim();

  if (restockQuantity && Number(restockQuantity) > 0) {
    const addQty = Number(restockQuantity);
    resource.totalQuantity += addQty;
    resource.availableQuantity += addQty;
    resource.lastRestockedAt = new Date();

    await ResourceAllocation.create({
      resourceId: resource._id,
      type: 'restock',
      quantity: addQty,
      status: 'completed',
      allocatedBy: req.user._id,
      notes: req.body.notes || `Restocked +${addQty} ${resource.unit}`,
    });
  }

  await resource.save();

  await logAudit({
    req,
    action: 'RESOURCE_UPDATED',
    entityType: 'Resource',
    entityId: resource._id,
    description: `Updated resource ${resource.resourceCode} (${resource.availableQuantity}/${resource.totalQuantity} available)`,
  });

  res.json({ success: true, message: 'Resource updated.', data: resource });
});

const allocateResource = asyncHandler(async (req, res, next) => {
  const {
    resourceId,
    type = 'mission_allocation',
    quantity,
    incidentId = null,
    assignmentId = null,
    targetShelterId = null,
    notes = '',
  } = req.body;

  const qty = Number(quantity);
  if (!resourceId || !qty || qty <= 0) {
    return next(new AppError('Valid resourceId and positive quantity are required.', 400));
  }

  const result = await runWithOptionalTransaction(async (session) => {
    const opts = session ? { session } : {};

    // Atomic conditional decrement prevents negative stock under concurrency
    const updatedResource = await Resource.findOneAndUpdate(
      { _id: resourceId, availableQuantity: { $gte: qty } },
      {
        $inc: {
          availableQuantity: -qty,
          allocatedQuantity: type === 'distribution' ? 0 : qty,
        },
      },
      { new: true, ...opts }
    );

    if (!updatedResource) {
      throw new AppError('Insufficient available quantity for this resource.', 409);
    }

    // Recalculate stock status
    if (updatedResource.availableQuantity <= 0) {
      updatedResource.status = 'out_of_stock';
    } else if (updatedResource.availableQuantity <= updatedResource.reorderThreshold) {
      updatedResource.status = 'low_stock';
    } else {
      updatedResource.status = 'in_stock';
    }
    await updatedResource.save(opts);

    // If camp transfer, credit or create matching stock record at destination shelter
    if (type === 'camp_transfer' && targetShelterId) {
      const targetShelter = await Shelter.findById(targetShelterId, null, opts);
      if (!targetShelter) {
        throw new AppError('Target relief camp not found.', 404);
      }
      const existingDest = await Resource.findOne(
        {
          managedByShelterId: targetShelterId,
          category: updatedResource.category,
          name: updatedResource.name,
        },
        null,
        opts
      );
      if (existingDest) {
        existingDest.totalQuantity += qty;
        existingDest.availableQuantity += qty;
        existingDest.lastRestockedAt = new Date();
        await existingDest.save(opts);
      } else {
        await Resource.create(
          [
            {
              resourceCode: generateCode('RES'),
              name: updatedResource.name,
              category: updatedResource.category,
              unit: updatedResource.unit,
              totalQuantity: qty,
              availableQuantity: qty,
              allocatedQuantity: 0,
              reorderThreshold: updatedResource.reorderThreshold,
              managedByShelterId: targetShelter._id,
              storageLocationName: targetShelter.name,
              location: targetShelter.location,
            },
          ],
          opts
        );
      }
    }

    const [allocation] = await ResourceAllocation.create(
      [
        {
          resourceId: updatedResource._id,
          type,
          incidentId,
          assignmentId,
          sourceShelterId: updatedResource.managedByShelterId,
          targetShelterId,
          quantity: qty,
          status: type === 'camp_transfer' || type === 'distribution' ? 'distributed' : 'allocated',
          allocatedBy: req.user._id,
          notes,
        },
      ],
      opts
    );

    return { updatedResource, allocation };
  });

  // Trigger low-stock alert if stock crossed threshold
  if (['low_stock', 'out_of_stock'].includes(result.updatedResource.status)) {
    await notifyRoles({
      roles: ['admin', 'relief_camp_admin'],
      type: 'resource_shortage',
      severity: result.updatedResource.status === 'out_of_stock' ? 'critical' : 'warning',
      title: `Resource ${result.updatedResource.status === 'out_of_stock' ? 'Depleted' : 'Low Stock'}: ${result.updatedResource.name}`,
      message: `${result.updatedResource.name} at ${result.updatedResource.storageLocationName} has only ${result.updatedResource.availableQuantity} ${result.updatedResource.unit} remaining (threshold: ${result.updatedResource.reorderThreshold}).`,
      relatedEntityType: 'Resource',
      relatedEntityId: result.updatedResource._id,
    });
  }

  await logAudit({
    req,
    action: `RESOURCE_${type.toUpperCase()}`,
    entityType: 'ResourceAllocation',
    entityId: result.allocation._id,
    description: `${type} of ${qty} ${result.updatedResource.unit} of ${result.updatedResource.name}`,
    metadata: { incidentId, targetShelterId, remaining: result.updatedResource.availableQuantity },
  });

  res.status(201).json({
    success: true,
    message: 'Resource transaction completed.',
    data: result,
  });
});

const listAllocations = asyncHandler(async (req, res) => {
  const { resourceId, incidentId, type } = req.query;
  const filter = {};
  if (resourceId) filter.resourceId = resourceId;
  if (incidentId) filter.incidentId = incidentId;
  if (type) filter.type = type;

  const history = await ResourceAllocation.find(filter)
    .populate('resourceId', 'resourceCode name category unit')
    .populate('incidentId', 'emergencyId title')
    .populate('sourceShelterId', 'campCode name')
    .populate('targetShelterId', 'campCode name')
    .populate('allocatedBy', 'fullName role')
    .sort({ createdAt: -1 })
    .limit(100);

  res.json({ success: true, data: history });
});

module.exports = {
  listResources,
  createResource,
  updateResource,
  allocateResource,
  listAllocations,
};
