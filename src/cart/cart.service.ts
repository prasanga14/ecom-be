import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Cart } from './entities/cart.entity';
import { Repository } from 'typeorm';
import { CartItem } from './entities/cart-item.entity';
import { Product } from 'src/products/entities/product.entity';
import { User } from 'src/users/entities/user.entity';

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(Cart)
    private readonly cartRepository: Repository<Cart>,
    @InjectRepository(CartItem)
    private readonly cartItemRepository: Repository<CartItem>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async getOrCreateCart(userId: number) {
    let cart = await this.cartRepository.findOne({
      where: { user: { id: userId } },
    });

    if (!cart) {
      const user = await this.userRepository.findOne({ where: { id: userId } });

      if (!user) throw new NotFoundException('User not found');

      cart = this.cartRepository.create({ user, items: [] });
      await this.cartRepository.save(cart);
    }
    return cart;
  }

  async addToCart(userId: number, productId: number, quantity: number) {
    const cart = await this.getOrCreateCart(userId);

    const product = await this.productRepository.findOne({
      where: { id: productId },
    });

    if (!product) throw new NotFoundException('Product not found');

    if (product.stock < quantity)
      throw new BadRequestException('Insufficient Stock');

    const existingItem = cart.items.find(
      (item) => item.product.id === productId,
    );

    if (existingItem) {
      existingItem.quantity += quantity;
      return this.cartItemRepository.save(existingItem);
    }

    const cartItem = this.cartItemRepository.create({
      cart,
      product,
      quantity,
    });

    return this.cartItemRepository.save(cartItem);
  }

  async getCart(useId: number) {
    const cart = await this.getOrCreateCart(useId);

    const total = cart.items.reduce(
      (sum, item) => sum + Number(item.product.price) * item.quantity,
      0,
    );

    return {
      ...cart,
      total,
    };
  }

  async updateCartItem(userId: number, itemId: number, quantity: number) {
    const cart = await this.getOrCreateCart(userId);
    const item = cart.items.find((item) => item.id === itemId);

    if (!item) throw new NotFoundException('Cart item not found');

    item.quantity = quantity;

    await this.cartItemRepository.save(item);
  }

  async removeCartItem(useId: number, itemId: number) {
    const cart = await this.getOrCreateCart(useId);

    const item = cart.items.find((item) => item.id === itemId);

    if (!item) throw new NotFoundException('Cart item not found');

    return this.cartItemRepository.remove(item);
  }

  async clearCart(userId: number) {
    const cart = await this.getOrCreateCart(userId);

    return this.cartItemRepository.remove(cart.items);
  }
}
