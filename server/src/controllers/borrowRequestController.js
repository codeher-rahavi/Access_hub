import {
  approveBorrowRequest,
  cancelBorrowRequest,
  confirmBorrowHandover,
  confirmBorrowReturn,
  createBorrowRequest,
  getBorrowRequestDetail,
  listIncomingBorrowRequests,
  listMyBorrowRequests,
  rejectBorrowRequest,
  requestBorrowReturn,
} from '../services/borrowRequestService.js'

export async function createBorrowRequestHandler(req, res, next) {
  try {
    const borrowRequest = await createBorrowRequest({
      user: req.user,
      body: req.body,
    })

    return res.status(201).json({
      success: true,
      message: 'Borrow request submitted successfully.',
      borrowRequest,
    })
  } catch (error) {
    return next(error)
  }
}

export async function listMyBorrowRequestsHandler(req, res, next) {
  try {
    const result = await listMyBorrowRequests({
      user: req.user,
      query: req.query,
    })

    return res.status(200).json({
      success: true,
      ...result,
    })
  } catch (error) {
    return next(error)
  }
}

export async function listIncomingBorrowRequestsHandler(req, res, next) {
  try {
    const result = await listIncomingBorrowRequests({
      user: req.user,
      query: req.query,
    })

    return res.status(200).json({
      success: true,
      ...result,
    })
  } catch (error) {
    return next(error)
  }
}

export async function getBorrowRequestByIdHandler(req, res, next) {
  try {
    const result = await getBorrowRequestDetail({
      user: req.user,
      borrowRequestId: req.params.id,
    })

    return res.status(200).json({
      success: true,
      ...result,
    })
  } catch (error) {
    return next(error)
  }
}

export async function approveBorrowRequestHandler(req, res, next) {
  try {
    const borrowRequest = await approveBorrowRequest({
      user: req.user,
      borrowRequestId: req.params.id,
      body: req.body,
    })

    return res.status(200).json({
      success: true,
      message: 'Borrow request approved and resource reserved.',
      borrowRequest,
    })
  } catch (error) {
    return next(error)
  }
}

export async function rejectBorrowRequestHandler(req, res, next) {
  try {
    const borrowRequest = await rejectBorrowRequest({
      user: req.user,
      borrowRequestId: req.params.id,
      body: req.body,
    })

    return res.status(200).json({
      success: true,
      message: 'Borrow request declined.',
      borrowRequest,
    })
  } catch (error) {
    return next(error)
  }
}

export async function cancelBorrowRequestHandler(req, res, next) {
  try {
    const borrowRequest = await cancelBorrowRequest({
      user: req.user,
      borrowRequestId: req.params.id,
      body: req.body,
    })

    return res.status(200).json({
      success: true,
      message: 'Borrow request cancelled.',
      borrowRequest,
    })
  } catch (error) {
    return next(error)
  }
}

export async function confirmBorrowHandoverHandler(req, res, next) {
  try {
    const borrowRequest = await confirmBorrowHandover({
      user: req.user,
      borrowRequestId: req.params.id,
      body: req.body,
    })

    const message =
      borrowRequest.status === 'active'
        ? 'Physical handover confirmed by both participants. Borrowing is now active.'
        : 'Handover confirmation recorded. Awaiting counterparty confirmation.'

    return res.status(200).json({
      success: true,
      message,
      borrowRequest,
    })
  } catch (error) {
    return next(error)
  }
}

export async function requestBorrowReturnHandler(req, res, next) {
  try {
    const borrowRequest = await requestBorrowReturn({
      user: req.user,
      borrowRequestId: req.params.id,
      body: req.body,
    })

    return res.status(200).json({
      success: true,
      message: 'Return request submitted. Awaiting owner confirmation.',
      borrowRequest,
    })
  } catch (error) {
    return next(error)
  }
}

export async function confirmBorrowReturnHandler(req, res, next) {
  try {
    const borrowRequest = await confirmBorrowReturn({
      user: req.user,
      borrowRequestId: req.params.id,
      body: req.body,
    })

    return res.status(200).json({
      success: true,
      message: 'Physical return confirmed and borrowing completed.',
      borrowRequest,
    })
  } catch (error) {
    return next(error)
  }
}
