import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Product } from './entities/product.entity';
import { Repository } from 'typeorm';
import { ProductDto } from './dtos/product.dto';
import { UpdateProductDto } from './dtos/update-product.dto';
import { NotFoundException } from '@nestjs/common';
import { Category } from 'src/categories/entities/category.entity';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
    @InjectRepository(Category)
    private categoryRepository: Repository<Category>,
  ) {}

  async getAll() {
    return await this.productRepository.find();
  }

  async getOne(id: number) {
    return this.productRepository.findOne({ where: { id } });
  }

  async create(productDto: ProductDto) {
    const category = await this.categoryRepository.findOne({
      where: { id: productDto.categoryId },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    const newProduct = this.productRepository.create({
      ...productDto,
      category,
    });
    return this.productRepository.save(newProduct);
  }

  async updateOne(id: number, updateProductDto: UpdateProductDto) {
    const product = await this.productRepository.findOne({ where: { id } });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    Object.assign(product, updateProductDto);

    await this.productRepository.save(product);
    return product;
  }

  async deleteOne(id: number) {
    return this.productRepository.delete({ id });
  }
}
