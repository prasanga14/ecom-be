import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Order } from './entities/order.entity';
import { Repository } from 'typeorm';
import { OrderItem } from './entities/order-item.entity';
import { Cart } from 'src/cart/entities/cart.entity';
import { CartItem } from 'src/cart/entities/cart-item.entity';
import { Product } from 'src/products/entities/product.entity';
import { OrderStatus } from './order-status.enum';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,
    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,
    @InjectRepository(CartItem)
    private readonly cartItemRepository: Repository<CartItem>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}

  async checkout(userId: number) {
    const cart = await this.cartRepository.findOne({ where: { id: userId } });

    if (!cart || !cart.items.length) {
      throw new BadRequestException('Cart is empty');
    }

    let totalPrice = 0;
    const orderItems: OrderItem[] = [];

    for (const item of cart.items) {
      const product = item.product;

      if (product.stock < item.quantity) {
        throw new BadRequestException(`${product.name} has insufficient stock`);
      }

      const subTotal = Number(product.price) * item.quantity;

      totalPrice += subTotal;

      product.stock -= item.quantity;

      await this.productRepository.save(product);

      const orderItem = this.orderItemRepository.create({
        product,
        quantity: item.quantity,
        priceAtPurchase: Number(product.price),
      });

      orderItems.push(orderItem);
    }

    const order = this.orderRepository.create({
      user: cart.user,
      totalPrice,
      status: OrderStatus.PENDING,
      orderItems,
    });

    const saveOrder = await this.orderRepository.save(order);

    await this.cartItemRepository.remove(cart.items);

    return saveOrder;
  }

  async getMyOrders(userId: number) {
    return this.orderRepository.find({
      where: {
        user: { id: userId },
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  async getOrderById(userId: number, orerId: number) {
    const order = await this.orderRepository.findOne({
      where: { id: orerId },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (order.user.id !== userId) {
      throw new ForbiddenException('Access denied');
    }

    return order;
  }

  getAllOrders() {
    return this.orderRepository.find({
      order: {
        createdAt: 'DESC',
      },
    });
  }

  async updateOrderStatus(orderId: number, status: OrderStatus) {
    const order = await this.orderRepository.findOne({
      where: { id: orderId },
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    order.status = status;

    return this.orderRepository.save(order);
  }
}
