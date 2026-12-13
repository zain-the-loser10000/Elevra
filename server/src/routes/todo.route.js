/**
 * @file todo.route.js
 * @module routes/todoRoutes
 * @description Todo endpoints, mounted at /api/v1/todo. Every route requires a session.
 */

const express = require('express');
const todoController = require('../controllers/todo.controller');
const { protect, requireAccess } = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(protect);

router.get('/get-all-todos', todoController.getAllTodos);
router.post('/create-todo', todoController.createTodo);
router.patch('/update-todo/:todoId', requireAccess, todoController.updateTodo);
router.patch(
  '/toggle-todo-complete/:todoId',
  requireAccess,
  todoController.toggleTodoCompletion
);
router.delete('/delete-todo/:todoId', todoController.deleteTodo);

module.exports = router;
