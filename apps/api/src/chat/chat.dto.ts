import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class ChatRequestDto {
  @IsString()
  @Matches(/^[a-zA-Z0-9_-]{16,64}$/)
  conversationId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  prompt!: string;
}
